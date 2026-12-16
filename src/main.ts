import {connectClient,connectConfigFrom,type ConnectConfig,type ConnectClient} from './payments/stripeConnect.js';
import {reconcileStripePayments} from './payments/invoicePayments.js';
import { recordCommentPrivateReply } from './db/commentPrivateReplies.js';
import { commentsConfigId } from './channels/meta/commentConnect.js';
import { withoutInstagramComments } from './channels/meta/comments.js';
import { insertInstagramComment } from './db/instagramComments.js';
import { registerInstagramCommentWorkers, registerInstagramCommentSweep } from './pipeline/instagramComments.js';
import type { PendingQuestion } from './core/types/conversation.js';
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import { randomBytes, createHmac } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import { sql } from 'kysely';
import { startWorker } from './worker/main.js';
import { mediaPortsFor, type MediaPorts, type PostCaptionReader, type OwnMediaReader } from './worker/mediaPorts.js';
import { routeChannelMedia } from './channels/channelMedia.js';
import { metaPostCaption } from './channels/meta/posts.js';
import { buildIngressApp } from './api/ingress.js';
import { registerWebApp } from './api/web/app.js';
import { parseSiteHosts, SITE_HOSTS_SHAPE } from './api/site/site.js';
import { anthropicPageTranscriber, anthropicDocumentReader, anthropicDraftTranslator, anthropicReplyRewriter, anthropicCatalogExtractor, anthropicPageFactsReader, anthropicAdvisorModel, anthropicAnalyzer, anthropicReplyWriter, anthropicTeamGroupModel } from './llm/anthropic.js';
import { parseGroupUpdate, type GroupUpdate } from './teamGroups/telegramGroup.js';
import { observeGroupUpdate, handleGroupUpdate, sweepGroups, type GroupPorts } from './teamGroups/handle.js';
import { allowanceUsedFor } from './db/allowance.js';
import { recordSpendAlone } from './db/usage.js';
import { fallbackSwitchedOn, llmFallbackFrom, llmProviderFrom, requestExtrasFor } from './llm/provider.js';
import { speaksOpenAi } from './llm/openAiFormat.js';
import { embeddingsFrom, installEmbeddings } from './llm/embed.js';
import { ownKeyEmbeddings } from './llm/ownKey.js';
import { refreshMeanings } from './retrieval/meanings.js';
import { aiProcessor, processorForLog, HOSTING } from './core/legal/processors.js';
import { readNewMail, type InboxSeen } from './channels/email/inboxReader.js';
import { businessesReadingInbox, liveMailAccount } from './db/mailAccounts.js';
import { isShowcase, withoutShowcases } from './db/showcase.js';
import { showcaseAdapters } from './channels/showcase.js';
import { invoiceLinkToken, resolveInvoiceLink } from './db/invoiceLinks.js';
import { invoicePdfViewOf } from './db/invoiceSending.js';
import { invoicePdf, invoicePdfFilename } from './core/books/invoicePdf.js';
import { sweepFollowUpWorkspaces } from './outbound/followUps.js';
import { remindDueInvoices } from './outbound/invoiceReminders.js';
import { zoneOf } from './db/zone.js';
import { dayKey } from './core/owner/i18n/format.js';
import { SANDBOX_BUSINESS_ID } from './trust/practiceSandbox.js';
import { signupModeFrom, signupCapFrom } from './core/owner/signup.js';
import { euUkSignupOpenFrom } from './core/legal/transfer.js';
import { systemSmtpConfigFrom, systemMailer, mailboxSystemMailer, firstThatSends, operatorAlertMail, asLetters, type SystemMail } from './channels/email/systemMail.js'
import { httpsMailConfigFrom, httpsSystemMailer, cappedMail, MAIL_PROVIDER_NAMES } from './channels/email/httpsMail.js';
import { botCheckConfigFrom, botCheckFrom, SIGNUP_GUARD, type BotCheck, type SignupGuard } from './api/web/botCheck.js';
import { stripeConfigFrom, stripeClient, type StripeClient } from './billing/stripe.js';
import { subscribeSweep, extraCustomersSweep, billingAlerts } from './pipeline/billing.js';
import { readAllAdSpend } from './pipeline/adSpendRead.js';
import { readAllShopifySales } from './pipeline/shopifySalesRead.js';
import { claimMailSend, mailCapsFrom } from './db/mailCaps.js';
import { latestBackupRun } from './db/backups.js';
import { readModelView, type ConfiguredModels, type ModelHealthView } from './db/modelChecks.js';
import { deployWatchSweep, readMainChain, unseenClock } from './pipeline/deployWatch.js';
import { backupFreshness } from './core/ops/backups.js';
import type { BackupWatchJob } from './queue/boss.js';;
import { liveBusinessIds } from './db/accounts.js';
import { deletionDueAlert } from './pipeline/deletionWatch.js';
import type { DeletionWatchJob } from './queue/boss.js';
import { META_SHAPE } from './core/channel/metaReadiness.js';
import { assertSafeRuntimeRole } from './db/runtimeIdentity.js';
import { assertSchemaCurrent } from './db/schemaVersion.js';
import { assertPilotTenant } from './db/pilotTenant.js';
import { templateState, parseApprovedTemplates } from './core/channel/templateReadiness.js';
import { resolveSendingRecords } from './outbound/dns.js';
import { refreshDomainCheckIfDue } from './outbound/domainCheck.js';
import { whatsappAdapter } from './channels/whatsapp/adapter.js';
import { emailAdapter } from './channels/email/adapter.js';
import type { MailTransport } from './channels/email/transport.js';
import { accountMailTransport } from './channels/email/accountTransport.js';
import { smtpMailTransport } from './channels/email/smtpTransport.js';
import { smtpConfigFrom } from './channels/email/smtp.js';
import { instagramAdapter } from './channels/instagram/adapter.js';
import { socialAppSecret, metaProfileLookup, metaProfilePhoto, type MetaFetch } from './channels/meta/messaging.js';
import { fetchFaces } from './worker/faces.js';
import { autoLinkDue } from './db/persons.js';
import { metaLoginFrom, metaAccountToken } from './channels/meta/connect.js';
import { adsLoginFrom, type AdsFetch } from './channels/meta/adSpend.js';
import { liveMetaAccount, markMetaAccountNeedsAttention, type MetaAccount } from './db/metaAccounts.js';
import { messengerAdapter } from './channels/messenger/adapter.js';
import { gmailSender, graphSender } from './channels/email/senders.js';
import { oauthClientsFrom, type OAuthFetch } from './connectors/oauth.js';
import { mintUnsubscribe, unsubscribeHeaders } from './outbound/unsubscribe.js';
import { deriveKey, acceptRetiredKeys, decryptSecret, encryptSecret, credentialFingerprint } from './security/credentials.js';
import { shopifyTransport, type ShopifyTransport } from './net/shopifyAdmin.js';
import { ShopifyPacer } from './net/shopifyOrders.js';
import { shopifyOrderLookup } from './pipeline/orderLookup.js';
import { shopifyAppFrom, type ShopifyApp } from './channels/shopify/install.js';
import { apolloSource } from './connectors/apollo.js';
import { OPTIONAL_RECIPIENTS, recipientNamed, unnamedRecipientProblems, type OptionalRecipient } from './core/legal/recipients.js';
import { metaAdapter, metaMediaFetcher, metaAudioFetcher } from './channels/whatsapp/meta.js';
import type { FetchLike } from './channels/whatsapp/client.js';
import { waLoginFrom } from './channels/whatsapp/embeddedSignup.js';
import { whatsAppAccountToken } from './channels/whatsapp/connect.js';
import { activeWhatsAppNumber, liveWhatsAppAccount, markWhatsAppNeedsAttention, type WhatsAppAccount } from './db/whatsappAccounts.js';
import { withTenantTx, lockConversation, createReadOnlyDb, poolState, type Db, type Tx } from './db/client.js';
import { advisorKeysFrom, sealAdvisor, openAdvisor } from './advisor/seal.js';
import { advisorMemory } from './advisor/memory.js';
import { documentStoresFrom } from './db/documents.js';
import { channelStore, ensureConversation, enqueueOutboundRow, knownClientName } from './db/channels.js';
import { prepareConversationOutbound, finishConversationOutbound, callProvider, type AdapterFor, type DriveEffect, type MailEnvelope, type MailHeadersFor } from './outbound/worker.js';
import { runCheck } from './pipeline/caseChecks.js';
import { suggestReply } from './pipeline/suggestReply.js';
import { askAsCustomer } from './pipeline/askAsCustomer.js';
import { firstLook } from './pipeline/firstLook.js';
import { QUEUES, OUTBOUND_POLL, processRoleFrom, unscheduleRetired, enqueueInbound, inboundGroup, type NotifyJob, type InboundJob, type SequenceSweepJob, type EchoJob } from './queue/boss.js';
import { AD_SPEND_CRON } from './core/ads/spend.js';
import { stopClock, type StopClock, runningJobs } from './queue/stopClock.js';
import { handleEcho, ECHO_SETTLE_SECONDS } from './pipeline/echo.js';
import { vapidFrom, type PushFetch } from './net/webPush.js';
import { metaReviewFrom } from './core/channel/metaReview.js';
import { runDueSteps } from './outbound/sequences.js';
import { webChatAdapter } from './channels/web_chat/adapter.js';
import { telegramFrom, type TelegramFetch } from './channels/telegram/adapter.js';
import { tiktokAppFrom, openTikTokGrant, packTikTokGrant, refreshTikTokGrant, TIKTOK_ACCESS_MARGIN_MS, type TikTokApp, type TikTokFetch } from './channels/tiktok/api.js';
import { tiktokDelivery, tiktokIngressAdapter, tiktokSendAdapter } from './channels/tiktok/messaging.js';
import { liveTikTokAccount, markTikTokNeedsAttention, rotateTikTokGrant, type TikTokAccount } from './db/tiktokAccounts.js';
import {
  openTikTokShopGrant, packTikTokShopGrant, refreshTikTokShopGrant, tiktokShopAppFrom, TIKTOK_SHOP_ACCESS_MARGIN_MS,
  type TikTokShopApp, type TikTokShopFetch,
} from './channels/tiktok_shop/api.js';
import { tiktokShopDelivery, tiktokShopIngressAdapter, tiktokShopSendAdapter } from './channels/tiktok_shop/messaging.js';
import { liveTikTokShopAccount, markTikTokShopNeedsAttention, rotateTikTokShopGrant, type TikTokShopAccount } from './db/tiktokShopAccounts.js';
import { START_CODE, telegramRoute } from './db/telegram.js';
import { GREETING_SIGNED, greetingFor, type GreetingSigned } from './core/conversation/greeting.js';
import { autonomyReleasedFor, disclosureFor, withDisclosure } from './core/conversation/disclosure.js';
import { disclosesFirst } from './db/opsFlags.js';
import { assistantNameOfConversation } from './db/assistants.js';
import type { ChannelEvent, InboundMessageEvent } from './channels/whatsapp/parse.js';
import { sendDueSurveys, surveyBusinessesDue } from './db/surveys.js';
import type { SurveySigned } from './core/conversation/survey.js';
import { deliverOwnerAlert, sendAlert, lateUrgentAlert, retryUndelivered, type NotifyDeps } from './pipeline/notify.js';
import { alarmReasons, backupFailureAlerts, mailboxAlerts, ownKeyAlerts } from './pipeline/alarms.js';
import type { JobWithMetadata } from 'pg-boss';
import { parseBusinessId, type BusinessId } from './core/types/ids.js';
import type { Locale } from './core/owner/i18n/locale.js';
import type { MailAttachment, ChannelAdapter } from './channels/contract.js';
import { practiceAdapter } from './channels/practice.js';
import { isPracticeCopy, expirePractice, expireWaitingDrafts, conversationExists, PRACTICE_CHANNEL } from './db/practice.js';
import { expireContactImports } from './db/contactImports.js';
import type { PgBoss } from 'pg-boss';
import type { DeployWatchJob, ErrorSweepJob, MetaErrorWatchJob, PracticeExpiryJob } from './queue/boss.js';
import { metaErrorAlert } from './pipeline/metaErrorWatch.js';
import { signupDigestAlert } from './pipeline/signupDigest.js';
import { allowanceAlerts, spendBreakerAlert } from './pipeline/allowanceWatch.js';
import { demotionAlerts, spotCheckSweep } from './pipeline/supervision.js';
import { connectionDecisionAlerts } from './pipeline/approvalWatch.js';
import { META_ERROR_ALERT_EVERY_HOURS } from './core/ops/metaErrors.js';
import type { ReportError } from './core/ops/appErrors.js';
import { installCrashReporting, txDatabase } from './worker/appErrors.js';
import { startHeartbeat } from './worker/heartbeat.js';
import { requestLogger } from './api/requestLog.js';
import { loggableLine, loggableMessage } from './security/loggable.js';
import { mailUnmailedLedger } from './db/erasureMail.js';
import { billingHeld, recordMetaOpen } from './db/billing.js';
import { syncKnowHow } from './db/knowHow.js';
import { claimMorningSummaries } from './db/morningSummary.js';
import { claimDeskAlerts } from './db/deskAlerts.js';
import { monthMailOn, monthReportsDue } from './pipeline/monthMail.js';
import { readEveryConnectedSystem } from './books/readIn.js';
import { retryStaleGrants } from './books/staleGrants.js';
import type { QboCall } from './books/connectors/quickbooks.js';
import { publicFetcher, publicPost, publicPush } from './net/publicFetch.js';
import { lookAtEverySite } from './pipeline/siteReread.js';
import { mailUnseenReplies, WEB_CHAT_MAIL_AFTER_S, type WebChatMailJob } from './pipeline/webChatMail.js';
import { sendHelpdeskCase, takeHelpdeskReply, type HelpdeskJob } from './pipeline/helpdesk.js';
import { helpdeskSigner } from './channels/email/helpdeskRef.js';

/**
 * PRODUCTION ENTRYPOINT (audit C1). Composes existing components — worker,
 * ingress, channel store, outbound drive — into the one process `npm start`
 * runs. No business logic lives here; only wiring.
 *
 * Routes mounted: GET/POST /webhook/whatsapp + GET /health. Tenant identity
 * comes exclusively from the channel credential (phone_number_id) — never from
 * anything a caller supplies. The /shadow/turn server that once broke that rule
 * (it read business_id from the request body, safe only for the trusted n8n
 * caller) was never mounted, and was deleted with n8n in M28.
 */

/** ── Env: validate names and shapes; never print values ─────────────────── */

/** 'disabled' = deployment mode: full stack up, no messaging surface —
 * for hosting the service before provider onboarding completes. Unset
 * WHATSAPP_PROVIDER means 'disabled'; an unknown value is still an error. */
export type WhatsAppProvider = 'meta' | '360dialog' | 'disabled';

export type ProdConfig = {
  provider: WhatsAppProvider;
  DATABASE_URL: string;
  ANTHROPIC_API_KEY: string;
  WEBHOOK_VERIFY_TOKEN: string;
  CREDENTIAL_KEY: string;
  /**
   * The address on the public privacy and deletion pages. `validateEnv` REQUIRES
   * it — those pages promise a way to write in — but the type leaves it optional
   * so a test that composes a config by hand is not forced to carry the whole
   * boot's checklist. The boot is where the rule lives; the type is not a rule.
   */
  LEGAL_CONTACT_EMAIL?: string;
  PORT: number;
  // 360dialog (present iff provider === '360dialog')
  D360_API_KEY?: string;
  D360_BASE_URL?: string;
  WEBHOOK_SECRET?: string;
  // Meta Cloud API (present iff provider === 'meta')
  META_WHATSAPP_ACCESS_TOKEN?: string;
  META_WHATSAPP_PHONE_NUMBER_ID?: string;
  META_WHATSAPP_BUSINESS_ACCOUNT_ID?: string;
  META_APP_SECRET?: string;
  META_GRAPH_API_VERSION: string;
  // G2b — speech-to-text, the one media setting that is not the channel's own
  // credential. Optional in every mode: absent, voice notes are refused with
  // `audio_unheard` and the owner is told why.
  TRANSCRIBE_API_KEY?: string;
  TRANSCRIBE_BASE_URL?: string;
  /**
   * G11 — the address buyers reach this installation at, for the proof link a
   * quote carries. Optional in every mode: absent, no link is attached and the
   * owner is told why. https only — a proof link is forwarded to a stranger's
   * phone, and it must not be sent over anything a network can read.
   */
  PUBLIC_BASE_URL?: string;
  /**
   * Rule 182 — the client ID of the Shopify app that carries the website chat's theme app embed
   * (integrations/shopify-theme). Optional: absent, the Shopify steps say to paste the line by hand, as before.
   */
  SHOPIFY_EMBED_APP?: string;
  /**
   * Phase 5 — the hosts that are the public site (`nomidoes.com,
   * www.nomidoes.com`). Optional: absent, no host is the site and `/` is the
   * door everywhere, as before. Plain host names, comma-separated.
   */
  SITE_HOSTS?: string;
  /**
   * CC-10 — the uptime heartbeat's address (a Healthchecks.io check). Optional:
   * absent, nothing is pinged and the boot says so once. A secret-ish token —
   * whoever has it can mark the check up — so it is never logged.
   */
  HEALTH_PING_URL?: string;
  /**
   * The person who runs Nomi until the company exists (the owner's decision at the Phase 4 gate, 2026-10-14): named
   * on the legal pages as who "we" means, with the contact address. Optional: absent, the pages name nobody and the
   * boot says so. Kept out of the repository on purpose: it is a person's name.
   */
  OPERATOR_PERSON?: string;
};

type Shape = (v: string) => boolean;
const BASE_SHAPES: Record<string, Shape> = {
  DATABASE_URL: (v) => v.startsWith('postgres'),
  WEBHOOK_VERIFY_TOKEN: (v) => v.length >= 16,
  CREDENTIAL_KEY: (v) => /^[0-9a-f]{64}$/i.test(v),
};
/**
 * A MODEL TO CALL — one key or the other, and the boot says which is missing.
 *
 * `ANTHROPIC_API_KEY` was unconditionally required, so an installation that
 * had moved to another provider still had to keep a live Anthropic credential
 * set to start at all — a secret kept only to satisfy a check, which is the
 * kind of secret that leaks. Either is now enough, and neither is not.
 */
const ANTHROPIC_SHAPE: Shape = (v) => v.length >= 20;

/**
 * SOMEWHERE TO WRITE — the address on the privacy and deletion pages.
 *
 * Both pages tell a buyer to ask for their data, and `/data-deletion` is the
 * URL Meta requires. Unset, the contact block rendered NOTHING: a page that
 * says "ask us" and then offers no way to ask. It is a public promise with no
 * door, so the boot refuses rather than serving it.
 *
 * A plain address — no display name, no `mailto:` — because that is what the
 * page puts inside a `mailto:` link.
 */
const LEGAL_CONTACT_SHAPE: Shape = (v) => /^[A-Za-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v);
const D360_SHAPES: Record<string, Shape> = {
  D360_API_KEY: (v) => v.length >= 8,
  D360_BASE_URL: (v) => v.startsWith('https://'),
  WEBHOOK_SECRET: (v) => v.length >= 32,
};
// M17.2: the Meta shapes are defined ONCE in core, so this fail-closed boot
// check and the owner-facing readiness page can never disagree about what
// "correctly configured" means.
const META_SHAPES: Record<string, Shape> = {
  META_WHATSAPP_ACCESS_TOKEN: META_SHAPE.accessToken,
  META_WHATSAPP_PHONE_NUMBER_ID: META_SHAPE.phoneNumberId,
  META_WHATSAPP_BUSINESS_ACCOUNT_ID: META_SHAPE.businessAccountId,
  META_APP_SECRET: META_SHAPE.appSecret,
};
// G2b — checked only when set. Absent is a real state (she refuses voice notes
// and says why); malformed is not, and must fail at boot rather than at the
// first voice note a buyer sends.
const OPTIONAL_SHAPES: Record<string, Shape> = {
  TRANSCRIBE_API_KEY: (v) => v.length >= 20,
  TRANSCRIBE_BASE_URL: (v) => v.startsWith('https://'),
  // G11 — a host, not a path: '/p/<token>' is appended to it.
  PUBLIC_BASE_URL: (v) => /^https:\/\/[^\s/]+(\/[^\s]*)?$/.test(v),
  // Rule 182 — a Shopify app's client ID: 32 hex characters.
  SHOPIFY_EMBED_APP: (v) => /^[0-9a-f]{32}$/.test(v),
  // Phase 5 — host names only: no scheme, no port, no path.
  SITE_HOSTS: SITE_HOSTS_SHAPE,
  // CC-10 — https, a host AND a path: the path is the check's key, so a bare
  // host would ping nothing, and `/fail` is appended to it on a bad tick.
  HEALTH_PING_URL: (v) => /^https:\/\/[^\s/?#]+\/[^\s]+$/.test(v),
  // REKEY — the key CREDENTIAL_KEY replaced, only during a rotation: read with, never sealed with.
  CREDENTIAL_KEY_PREVIOUS: (v) => /^[0-9a-f]{64}$/i.test(v),
  // A person's name as written: letters (any script), spaces, the marks names carry; 2–80 characters.
  OPERATOR_PERSON: (v) => /^\p{L}[\p{L}\p{M} .'’-]{1,79}$/u.test(v.trim()),
};

export function validateEnv(env: Record<string, string | undefined>, recipients: readonly OptionalRecipient[] = OPTIONAL_RECIPIENTS):
  | { ok: true; cfg: ProdConfig }
  | { ok: false; problems: string[] } {
  // D18 — a service that would receive someone's data, switched on before the privacy page names it.
  const problems: string[] = [...unnamedRecipientProblems(env, recipients)];

  // Explicit provider choice; unset = deployment mode (no messaging).
  const provider = env['WHATSAPP_PROVIDER'] ?? 'disabled';
  if (provider !== 'meta' && provider !== '360dialog' && provider !== 'disabled') {
    problems.push(`WHATSAPP_PROVIDER: must be 'meta', '360dialog', or 'disabled'`);
  }
  const shapes: Record<string, Shape> = {
    ...BASE_SHAPES,
    ...(provider === '360dialog' ? D360_SHAPES : {}),
    ...(provider === 'meta' ? META_SHAPES : {}),
  };
  for (const [name, shape] of Object.entries(shapes)) {
    const v = env[name];
    if (!v) problems.push(`${name}: missing`);
    else if (v.includes('CHANGE_ME')) problems.push(`${name}: placeholder`);
    else if (!shape(v)) problems.push(`${name}: invalid shape`);
  }
  // The public legal pages must have a working address on them.
  const legalContact = env['LEGAL_CONTACT_EMAIL'];
  if (!legalContact) problems.push('LEGAL_CONTACT_EMAIL: missing (the privacy and data-deletion pages are public and must carry an address a customer can write to)');
  else if (!LEGAL_CONTACT_SHAPE(legalContact)) problems.push('LEGAL_CONTACT_EMAIL: invalid shape (a plain address, e.g. privacy@example.com — no display name, no mailto:)');

  // N6a — the model provider: Anthropic's key, or another provider's trio.
  const anthropicKey = env['ANTHROPIC_API_KEY'];
  const otherProvider = llmProviderFrom(env, '').name === 'custom';
  if (!otherProvider) {
    if (!anthropicKey) problems.push('ANTHROPIC_API_KEY: missing (or set LLM_BASE_URL, LLM_API_KEY and LLM_MODEL for another provider)');
    else if (anthropicKey.includes('CHANGE_ME')) problems.push('ANTHROPIC_API_KEY: placeholder');
    else if (!ANTHROPIC_SHAPE(anthropicKey)) problems.push('ANTHROPIC_API_KEY: invalid shape');
  }
  const graphVersion = env['META_GRAPH_API_VERSION'] ?? 'v23.0';
  if (provider === 'meta' && !/^v\d+\.\d+$/.test(graphVersion)) {
    problems.push('META_GRAPH_API_VERSION: invalid shape');
  }
  // G2b — OPTIONAL, but checked when present: a malformed key would otherwise
  // boot green and refuse every voice note at the first one a buyer sends.
  for (const [name, shape] of Object.entries(OPTIONAL_SHAPES)) {
    const v = env[name];
    if (v === undefined || v === '') continue;
    if (v.includes('CHANGE_ME')) problems.push(`${name}: placeholder`);
    else if (!shape(v)) problems.push(`${name}: invalid shape`);
  }
  // THE SPLIT (2026-12-11) — a misspelt role would otherwise start a process that quietly takes no jobs, or all of them.
  try { processRoleFrom(env); } catch (e) { problems.push((e as Error).message); }
  if (problems.length) return { ok: false, problems };

  const pick = (name: string): { [k: string]: string } | Record<string, never> =>
    env[name] !== undefined ? { [name]: env[name] } : {};
  return {
    ok: true,
    cfg: {
      provider: provider as WhatsAppProvider,
      DATABASE_URL: env['DATABASE_URL']!,
      ANTHROPIC_API_KEY: env['ANTHROPIC_API_KEY'] ?? '',
      WEBHOOK_VERIFY_TOKEN: env['WEBHOOK_VERIFY_TOKEN']!,
      LEGAL_CONTACT_EMAIL: env['LEGAL_CONTACT_EMAIL']!.trim(),
      CREDENTIAL_KEY: env['CREDENTIAL_KEY']!,
      PORT: Number(env['PORT']) || 8787,
      META_GRAPH_API_VERSION: graphVersion,
      ...pick('D360_API_KEY'), ...pick('D360_BASE_URL'), ...pick('WEBHOOK_SECRET'),
      ...pick('META_WHATSAPP_ACCESS_TOKEN'), ...pick('META_WHATSAPP_PHONE_NUMBER_ID'),
      ...pick('META_WHATSAPP_BUSINESS_ACCOUNT_ID'), ...pick('META_APP_SECRET'),
      ...(env['TRANSCRIBE_API_KEY'] ? pick('TRANSCRIBE_API_KEY') : {}),
      ...(env['TRANSCRIBE_BASE_URL'] ? pick('TRANSCRIBE_BASE_URL') : {}),
      ...(env['PUBLIC_BASE_URL'] ? pick('PUBLIC_BASE_URL') : {}),
      ...(env['SHOPIFY_EMBED_APP'] ? pick('SHOPIFY_EMBED_APP') : {}),
      ...(env['SITE_HOSTS'] ? pick('SITE_HOSTS') : {}),
      ...(env['HEALTH_PING_URL'] ? pick('HEALTH_PING_URL') : {}),
      ...(env['OPERATOR_PERSON'] ? pick('OPERATOR_PERSON') : {}),
    },
  };
}

/** ── Internal application secrets: generated, never a stop condition ────── */

const GENERATED_SECRETS: readonly { name: string; bytes: number }[] = [
  { name: 'WEBHOOK_SECRET', bytes: 32 },
  { name: 'WEBHOOK_VERIFY_TOKEN', bytes: 16 },
  { name: 'CREDENTIAL_KEY', bytes: 32 },
];

/**
 * Generate any missing internal secret with crypto.randomBytes, persist it to
 * .env (append-only — an existing value is NEVER overwritten), and export it
 * to the current process. Values are never logged; callers get names only.
 *
 * ON EPHEMERAL HOSTS THIS IS A DATA-LOSS HAZARD, NOT A CONVENIENCE.
 *
 * .env does not survive a Railway deploy. An installation that never set these
 * in the HOST environment regenerates them on every boot, and the three
 * secrets fail very differently:
 *
 *   WEBHOOK_VERIFY_TOKEN  regenerating breaks provider registration — the
 *                         webhook stops verifying until it is re-registered.
 *
 *   CREDENTIAL_KEY        regenerating is unrecoverable. It is the AES-256-GCM
 *                         key for `channel_credentials` (src/security/credentials.ts),
 *                         so every stored WhatsApp credential becomes
 *                         permanently undecryptable — the ciphertext is still
 *                         there and nothing can read it again. It is ALSO the
 *                         seed for the web session secret (see `sessionSecret`
 *                         below), so every owner session is invalidated at the
 *                         same moment. The owner is logged out of a product
 *                         whose channel has just gone dark, and re-entering the
 *                         credentials is the only way back.
 *
 * validateEnv cannot catch any of this: generation runs first and always
 * succeeds, so by the time validation looks, the variable is present and
 * well-formed. Presence is not stability. That is what
 * `assertStableCredentialKey` below is for.
 *
 * Run locally once and paste the .env values into the host's environment.
 */
export function ensureGeneratedSecrets(envPath = '.env'): string[] {
  const generated: string[] = [];
  let toAppend = '';
  for (const { name, bytes } of GENERATED_SECRETS) {
    if (process.env[name]) continue;
    const value = randomBytes(bytes).toString('hex');
    process.env[name] = value;
    toAppend += `${name}=${value}\n`;
    generated.push(name);
  }
  if (toAppend) {
    appendFileSync(envPath, (existsSync(envPath) ? '' : '# generated secrets\n') + toAppend, { mode: 0o600 });
  }
  return generated;
}

/**
 * Boot gate — CREDENTIAL_KEY must be SUPPLIED, not generated.
 *
 * Joins runtimeIdentity, schemaVersion and pilotTenant as a refuse-to-serve
 * guard, with the same production/non-production asymmetry: production throws,
 * everywhere else warns, so a developer on a fresh checkout is never locked out
 * of their own machine.
 *
 * It runs EARLIER than the other three, before the database is even opened,
 * because unlike them it needs nothing but the result of secret generation —
 * and because every boot past this point with a fresh key is one that has
 * already orphaned the stored credentials.
 *
 * Stronger than M27's OWNER_ACCESS_CODE guard, deliberately. A regenerated
 * access code locks the owner out until someone reads a log line; a regenerated
 * CREDENTIAL_KEY destroys data that no log line can recover.
 */
export function assertStableCredentialKey(
  generatedNames: readonly string[],
  opts: { readonly production: boolean; readonly warn?: (msg: string) => void },
): void {
  if (!generatedNames.includes('CREDENTIAL_KEY')) return;

  const problem =
    'CREDENTIAL_KEY was generated at boot, not supplied by the environment.\n' +
    'It was written to .env, which does not survive a deploy on an ephemeral\n' +
    'host, so the next boot generates a different one. When that happens:\n' +
    '  - every stored WhatsApp credential in channel_credentials becomes\n' +
    '    permanently undecryptable (the ciphertext survives; the key does not)\n' +
    '  - every owner session is invalidated, because the web session secret is\n' +
    '    derived from this key\n' +
    'Set it in the HOST environment and redeploy. To keep the credentials that\n' +
    'are already stored, use the value currently in .env:\n' +
    '  grep ^CREDENTIAL_KEY= .env\n' +
    'If .env is gone, the stored credentials are unrecoverable and the channel\n' +
    'must be re-authorised — see docs/operations/SECRET-ROTATION.md.';

  if (opts.production) throw new Error(problem);
  (opts.warn ?? ((m: string) => console.warn(m)))(
    `WARNING (not enforced outside production):\n${problem}`,
  );
}

/** Minimal .env loader (no dependency; Railway injects env directly). */
export function loadDotEnv(path = '.env'): void {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && m[1] && process.env[m[1]] === undefined) process.env[m[1]] = m[2] ?? '';
  }
}

/** ── Composition ────────────────────────────────────────────────────────── */

export type Production = {
  /** Settles once every step `close()` gave up on has really ended (src/queue/stopClock.ts). */
  leftBehind(): Promise<void>;
  readonly app: FastifyInstance;
  readonly db: Db;
  readonly boss: PgBoss;
  readonly ownerAccessCode: string;
  readonly ownerAccessCodeGenerated: boolean;
  /** The channels with a webhook mounted here — empty in deployment mode. */
  readonly channels: readonly string[];
  /** CC-10 — the process's error recorder; the CLI hands it the process's own crashes. */
  readonly reportError: ReportError;
  /** 0165 — the provider and model this deployment is configured for: what /health and the heartbeat ask about. */
  readonly primaryModel: ConfiguredModels;
  /** 0217 — why the heartbeat must fail though the app answers: a backup, the operator's mailbox, an alert that reached nobody. */
  readonly alarms: () => Promise<readonly string[]>;
  close(): Promise<void>;
};

/**
 * PILOT_BUSINESS_ID's default: the demo's business, which exists only in a
 * seeded development database (M23 — production refuses to boot on it).
 */
const DEMO_PILOT_BUSINESS_ID = 'de300000-0000-4000-8000-0000000000b1';

/**
 * CH7 — the caption of the shop's own post, with the token a customer's name
 * is looked up with: the workspace's OWN Page token when it connected one, the
 * installation's otherwise (only the pilot's accounts route there). A token
 * that needs attention reads nothing.
 */
function postCaptionReader(cfg: {
  readonly credentialKey: Buffer;
  readonly envToken: string | null;
  readonly graphVersion: string;
  readonly fetchImpl?: MetaFetch | undefined;
}): PostCaptionReader {
  return async ({ db, businessId, postId }) => {
    try {
      const account = await withTenantTx(db, businessId, (tx) => liveMetaAccount(tx, businessId));
      const token = account ? (account.needsAttention ? null : metaAccountToken(account, cfg.credentialKey)) : cfg.envToken;
      if (!token) return null;
      return await metaPostCaption({ accessToken: token, graphVersion: cfg.graphVersion, fetchImpl: cfg.fetchImpl })(postId);
    } catch {
      return null;
    }
  };
}

/**
 * WA — a business's own WhatsApp number fetches its own photos and voice
 * notes, with its own token. Null when it has none, or the token needs
 * attention: the installation's fetchers serve, as before.
 */
function ownMediaReader(cfg: {
  readonly credentialKey: Buffer; readonly appSecret: string; readonly graphVersion: string;
  readonly fetchImpl?: FetchLike | undefined;
}): OwnMediaReader {
  return async ({ db, businessId }) => {
    try {
      const account = await withTenantTx(db, businessId, (tx) => liveWhatsAppAccount(tx, businessId));
      if (!account || account.needsAttention) return null;
      const token = whatsAppAccountToken(account, cfg.credentialKey);
      if (!token) return null;
      const c = {
        accessToken: token, phoneNumberId: account.phoneNumberId, appSecret: cfg.appSecret, graphVersion: cfg.graphVersion,
        ...(cfg.fetchImpl ? { fetchImpl: cfg.fetchImpl } : {}),
      };
      return { image: metaMediaFetcher(c), audio: metaAudioFetcher(c) };
    } catch {
      return null;
    }
  };
}

export async function buildProduction(
  cfg: ProdConfig,
  overrides?: {
    adapter?: ChannelAdapter;
    logger?: boolean;
    /** A3 — tests read the code out of what would have been mailed. */
    systemMail?: SystemMail;
    /** BOT — tests only: a check that answers without calling a provider. */
    botCheck?: BotCheck;
    /**
     * BOT — tests only: the database's limits on the door. Absent is
     * production's (SIGNUP_GUARD); null, none — for a file that signs many
     * workspaces up from one address within the hour. The limits themselves
     * are held by tests/integration/bot-check.test.ts, on production's.
     */
    signupGuard?: SignupGuard | null;
    /** BILL — tests only: Stripe's client with the network a recorder, and its webhook secret. */
    stripe?: { readonly client: StripeClient; readonly webhookSecret: string };
    stripeConnect?: {readonly config:ConnectConfig;readonly client:ConnectClient}|null;
    /**
     * G2b — the transcriber and media fetchers, beside `adapter` and for the
     * same reason: a test that swaps the provider must also swap where media
     * comes from, or a simulated voice note would be fetched from Meta.
     */
    media?: MediaPorts;
    /** B2 (0268) — tests only: the meanings' provider (null: none). Production reads it from the environment (`embeddingsFrom`). */
    embeddings?: import('./llm/embed.js').EmbeddingProvider | null;
    /** G2b — model ports, tests only; production builds them from the key. */
    models?: Parameters<typeof startWorker>[2];
    /**
     * S6 — tests only: survey sentences as if a reader had signed them. Production never passes it: a sentence is
     * signed in src/core/conversation/survey.ts, by name, in the commit that names the reader.
     */
    surveySigned?: SurveySigned;
    /** S7 — tests only: Telegram's Bot API, instead of the network. */
    telegramFetch?: TelegramFetch;
    /**
     * 0215 — tests only: TikTok's developer app and its API, instead of the environment and the network. Production
     * reads TIKTOK_* only once the privacy page names TikTok (D18); tests stand in a fake here.
     */
    tiktok?: { readonly app: TikTokApp; readonly fetch: TikTokFetch };
    /** Rule 201 — tests only: TikTok Shop's Partner Center app and its API, instead of the environment and the network. */
    tiktokShop?: { readonly app: TikTokShopApp; readonly fetch: TikTokShopFetch };
    /** S7 — tests only: the /start greeting, and (S6) the survey's thank-you, as if their readers had signed them. */
    greetingSigned?: GreetingSigned;
    surveyThanksSigned?: SurveySigned;
    /** CH3 — tests only: how long an echo waits before it is read (production: ECHO_SETTLE_SECONDS). */
    echoSettleSeconds?: number;
    /** G5b — tests only: the push service, instead of the network. */
    pushFetch?: PushFetch;
    /** G10 — tests only: the translator, instead of the model. */
    draftTranslator?: import('./llm/ports.js').DraftTranslator;
    replyRewriter?: import('./llm/ports.js').ReplyRewriter;
    /** The advisor batch — tests only: the advisor's model, instead of the provider. */
    advisorModel?: import('./llm/ports.js').AdvisorModel;
    /** Block G — tests only: the staff groups' model. */
    teamGroupModel?: import('./llm/ports.js').TeamGroupModel;
    /**
     * The pre-pilot walkthrough only: as if the AI disclosure had passed native
     * review. Production never passes it — there is no environment variable
     * for this, on purpose: an escape hatch on this gate would be typed at
     * 2 a.m. from a terminal history.
     */
    autonomyReleased?: () => boolean;
    /**
     * C4.a — the mail transport, tests only. Absent is production's own
     * (C6): `accountMailTransport`, bound to each job's business, sending
     * through the mailbox she connected and refusing when there is none. A test
     * passes the recording fake so it can assert the subject, the recipient
     * and the unsubscribe headers rather than only that something was called.
     */
    mailTransport?: MailTransport;
    /**
     * The fetch the Instagram and Messenger adapters call Meta with — tests
     * only, so a name lookup or a send never leaves the process. Production
     * uses the platform fetch.
     */
    metaFetch?: MetaFetch;
    /** WA — Meta's WhatsApp API as a test sees it: a business's own number sends and fetches through this. */
    whatsappFetch?: FetchLike;
    /** 5.5 — Shopify as a test sees it: the order lookups and the connect page ask through this. */
    shopifyTransport?: ShopifyTransport;
    /** Rule 194 — the installation's Shopify app as a test sets it (null: none); absent, read from the environment. */
    shopifyApp?: ShopifyApp | null;
    /** 0238 — Meta's Marketing API as a test sees it: the ads login and the Insights read go through this. */
    adsFetch?: AdsFetch;
  },
): Promise<Production> {
  // Worker first: it owns the pool and pg-boss; ingress reuses both.
  // G2b — and it is handed the ports it needs to hear and see. Before this
  // call carried them, both paths were dead in production however the host
  // was configured.
  // G13 — ONE set of media ports for this process: the worker hears with them
  // and the Command Center plays back through the same fetcher. Built once, so
  // a test that injects its own cannot end up with the web app using another.
  const mediaPorts: MediaPorts = {
    // CH7 — the shop's own post, read with its own Page token: before the
    // given ports, so a test's own media ports still have it, and a test's
    // own `postCaption` wins.
    postCaption: postCaptionReader({
      credentialKey: deriveKey(cfg.CREDENTIAL_KEY),
      envToken: process.env['META_PAGE_ACCESS_TOKEN']?.trim() || null,
      graphVersion: cfg.META_GRAPH_API_VERSION,
      fetchImpl: overrides?.metaFetch,
    }),
    // WA — a business's own number fetches its own media.
    ownMedia: ownMediaReader({
      credentialKey: deriveKey(cfg.CREDENTIAL_KEY), appSecret: cfg.META_APP_SECRET ?? '',
      graphVersion: cfg.META_GRAPH_API_VERSION, fetchImpl: overrides?.whatsappFetch,
    }),
    // 5.5 — the Shopify order lookup, one pacer for the process (Shopify meters per app and store).
    orderLookups: (() => {
      const credentialKey = deriveKey(cfg.CREDENTIAL_KEY);
      const pacer = new ShopifyPacer();
      const transport = overrides?.shopifyTransport ?? shopifyTransport;
      const shopifyApp = shopifyAppFrom(process.env);
      return ({ db, businessId }) => shopifyOrderLookup({ db, businessId, credentialKey, transport, pacer, shopifyApp });
    })(),
    ...(overrides?.media ?? mediaPortsFor({
      ...cfg,
      // Rule 167 — the reply model's OpenAI key transcribes when no key of its own is set; the bot fetches Telegram's files.
      LLM_BASE_URL: process.env['LLM_BASE_URL'], LLM_API_KEY: process.env['LLM_API_KEY'],
      TELEGRAM_BOT_TOKEN: process.env['TELEGRAM_BOT_TOKEN'],
    })),
  };
  // REKEY — a rotation in progress: tokens sealed with the key this one
  // replaced are still opened (never sealed) until tools/rekey.mjs re-seals them.
  const retired = process.env['CREDENTIAL_KEY_PREVIOUS'];
  acceptRetiredKeys(retired ? [deriveKey(retired)] : []);
  if (retired) console.log('CREDENTIAL_KEY_PREVIOUS is set: tokens sealed with the old key are still opened until tools/rekey.mjs re-seals them. Remove it afterwards (docs/operations/SECRET-ROTATION.md).');
  const { db, boss, errors, watch, health, modelClient, ownKeys, primaryModel } = await startWorker({
    DATABASE_URL: cfg.DATABASE_URL, ANTHROPIC_API_KEY: cfg.ANTHROPIC_API_KEY,
    // G11 — the worker mints the proof link a quote carries, so it needs the
    // address as much as the web app does.
    ...(cfg.PUBLIC_BASE_URL ? { PUBLIC_BASE_URL: cfg.PUBLIC_BASE_URL } : {}),
    // CC-10 — whoever runs this installation hears of its errors.
    PILOT_BUSINESS_ID: process.env['PILOT_BUSINESS_ID'] ?? DEMO_PILOT_BUSINESS_ID,
    // THE SPLIT (2026-12-11) — pages only, jobs only, or both (src/queue/boss.ts).
    ROLE: processRoleFrom(process.env),
    // Rule 192 — opens the workspaces' own keys, sealed with the same key as every other credential.
    CREDENTIAL_KEY: cfg.CREDENTIAL_KEY,
  }, mediaPorts, overrides?.models ?? {},
    {
      ...(overrides?.autonomyReleased ? { autonomyReleased: overrides.autonomyReleased } : {}),
      ...(overrides?.surveyThanksSigned ? { surveyThanksSigned: overrides.surveyThanksSigned } : {}),
    });

  // M19 (B0) — refuse to serve if the RUNTIME connection is not subject to
  // tenant isolation. Every RLS policy targets nomi_app; a superuser or
  // BYPASSRLS connection ignores row security while /health still reports
  // green. In production this throws; elsewhere it warns, so migrations, seeds
  // and tests (which connect as the admin role on purpose) are unaffected.
  await assertSafeRuntimeRole(db, { production: process.env['NODE_ENV'] === 'production' });

  // Release hardening — refuse to serve on a STALE schema. `select 1` succeeds
  // on the old schema, so a version gap used to deploy green and only surface
  // when the send path touched a column that was not there yet. Ahead is fine
  // (migrations are additive, ADR-0007) — that is what keeps rollback safe.
  await assertSchemaCurrent(db, { production: process.env['NODE_ENV'] === 'production' });

  // J3 (0263) — the trial's clock waits for Meta: Instagram and Messenger start it from the day Meta approved Nomi's
  // app, which the database learns here from the operator's one variable.
  { const review = metaReviewFrom(process.env); await recordMetaOpen(db, review.state === 'approved' ? review.on : null); }

  // Rule 159 (0274) — the vault of selling know-how in the database brought up to the code's reviewed copy. A failure is
  // said and the app still serves: the turns read the vault from the code, so only the owner's page would be stale.
  await syncKnowHow(db).then(
    (n) => { if (n > 0) console.log(`know-how: ${n} vault rows brought up to date`); },
    (e: unknown) => { console.error('know-how: the vault could not be brought up to date:', loggableMessage(e instanceof Error ? e.message : String(e))); },
  );

  // M23 — WHOSE factory is this? PILOT_BUSINESS_ID decides which business every
  // owner surface reads, and it defaults to the DEMO id, which exists only in a
  // seeded development database. On live production the sole business was the
  // practice sandbox, so the owner was going to land on an absent tenant (loud:
  // the first product dies on a foreign key) or inside the sandbox itself
  // (silent: it all works, into the space whose reset archives conversations).
  // Neither shows on /health. Refuse, as with role and schema.
  const PILOT_BUSINESS_ID = process.env['PILOT_BUSINESS_ID'] ?? DEMO_PILOT_BUSINESS_ID;
  const SANDBOX_ID = process.env['SANDBOX_BUSINESS_ID'] ?? SANDBOX_BUSINESS_ID;
  await assertPilotTenant(db, {
    pilotBusinessId: PILOT_BUSINESS_ID,
    sandboxBusinessId: SANDBOX_ID,
    production: process.env['NODE_ENV'] === 'production',
  });

  /**
   * 0128 — BILLING RESILIENCE: the model provider's account, in both modes
   * (Practice runs turns in deployment mode too). Every five minutes: while it
   * refuses for billing, one small call asks whether it answers again, the
   * operator's escalating alert goes when due, and the end is told. Every hour,
   * where the provider has a balance to read (DeepSeek): the low-balance steps.
   * Each run is a few rows read when nothing is wrong (src/pipeline/providerWatch.ts).
   */
  await boss.schedule(QUEUES.provider, '*/5 * * * *', {});
  // 0165 — and every five minutes, the smallest real call to the model, timed: what /health says (modelHealth.ts).
  await boss.work(QUEUES.provider, async () => { await health.check(); await watch.sweep(); });
  void health.check();   // once at boot, so /health is not "unknown" for the first five minutes
  await boss.schedule(QUEUES.providerBalance, '25 * * * *', {});
  await boss.work(QUEUES.providerBalance, async () => { await watch.balanceSweep(); });

  // B2 (0268, the owner's Q-B2) — the meanings: made by the provider that answers, when that is OpenAI itself, and kept
  // up to date every five minutes (src/retrieval/meanings.ts). With none, every search runs on names, as before.
  const meanings = overrides?.embeddings !== undefined ? overrides.embeddings : embeddingsFrom(process.env);
  // Rule 192 — a workspace that gave its own OpenAI key has its meanings made on it.
  installEmbeddings(meanings ? ownKeyEmbeddings({ nomi: meanings, book: ownKeys }) : null);
  if (meanings) {
    await boss.schedule(QUEUES.meanings, '*/5 * * * *', {});
    await boss.work(QUEUES.meanings, async () => {
      const r = await refreshMeanings(db, meanings);
      if (r.made > 0) console.log(`[meaning] ${r.made} meaning(s) made in ${r.workspaces} workspace(s)`);
    });
  } else await boss.unschedule(QUEUES.meanings).catch(() => undefined);

  // /health is the one route both modes share. providerStatus reports the
  // messaging surface; db is probed live; the worker infra is up in both modes.
  //
  // 0128 / 0165 — and `model` says what the last REAL call to the model provider
  // said (src/pipeline/modelHealth.ts: a check every five minutes, and every
  // call the app makes): 'answering', 'slow', 'not_answering' (with
  // `model_reason`), 'refusing' while it refuses for billing, 'unknown' when
  // nothing checked in the last twelve minutes. It said 'answering' through a
  // whole day on which every call timed out (2026-10-15). Still a 200:
  // the app serves, the owner answers by hand, and Railway reads /health only
  // to let a deploy go live ("Railway does not monitor the healthcheck endpoint
  // after the deployment has gone live", docs.railway.com/reference/healthchecks)
  // — a 503 here would block the very deploy that might fix it. The heartbeat
  // reads this field and pings its /fail (src/worker/heartbeat.ts).
  const mountHealth = (a: FastifyInstance, providerStatus: 'active' | 'disabled') => {
    a.get('/health', async (_req, reply) => {
      let dbOk = false;
      try { await sql`select 1`.execute(db); dbOk = true; } catch { /* → 503 */ }
      // 0165 — what the last real call said: answering, slow, not answering (with why), refusing for billing, or
      // unknown when nothing has checked lately. Never "answering" without a call that answered.
      let view: ModelHealthView = { model: 'unknown', ms: null, checkedAt: null, reason: null, fallback: 'off', fallbackOn: false, serving: 'none' };
      if (dbOk) {
        try { view = await readModelView(db, primaryModel); } catch { /* unknown */ }
      }
      return reply.code(dbOk ? 200 : 503).send({
        ok: dbOk, db: dbOk, worker: true, provider: providerStatus, model: view.model,
        model_ms: view.ms, model_checked_at: view.checkedAt?.toISOString() ?? null,
        ...(view.reason ? { model_reason: view.reason } : {}),
        // 0166 — the fallback's own word ('off': none configured), whether failing over is on, and who writes now.
        fallback: view.fallback, fallback_on: view.fallbackOn, serving: view.serving,
      });
    });
  };

  // M9 Command Center: owner-facing web control surface over the existing
  // engine, behind owner login. Mounted in both modes so the owner can manage
  // products/employee/etc. even before messaging is live.
  // Owner login: explicit OWNER_ACCESS_CODE, else generated (logged once by
  // the CLI so the founder can grab it; set it in the host for stability).
  const ownerAccessCode = process.env['OWNER_ACCESS_CODE'] || randomBytes(4).toString('hex');
  // M25 — the installation's REAL template capability, resolved once. A template
  // is approved by Meta, not by us, and we must not call Meta to find out — so
  // the operator records it beside the credentials. Empty (the state today) =
  // 'none', which keeps an out-of-window message with the owner.
  // One derivation of the web session secret: the Command Center signs its
  // cookies with it and C4.a's unsubscribe tokens are keyed from it, and two
  // copies of that line would be two secrets the day one of them is edited.
  /**
   * Her own mail server, when the host configured one. It TAKES PRECEDENCE over
   * a connected mailbox: an operator who set SMTP_* said which server this
   * installation sends through, and silently preferring a mailbox somebody
   * connected months ago would send her mail from an address she did not choose
   * today. Unset, this is null and the mailbox path (C6) is what runs.
   */
  const smtpConfig = smtpConfigFrom(process.env);
  // A3 — mail from the INSTALLATION (sign-in codes), never a business's outreach.
  const systemSmtp = systemSmtpConfigFrom(process.env);
  // The operator's connected mailbox first (HTTPS — works where the host blocks
  // SMTP, as Railway's Hobby plan does), then SMTP. Only the mailbox the
  // operator NAMED as SYSTEM_SMTP_USER, and only in the operator's own workspace.
  // Rule 169 — Nomi's own mail leaves as a letter beside its text; the seal is the PNG the app serves.
  const letterHome = cfg.PUBLIC_BASE_URL ? cfg.PUBLIC_BASE_URL.replace(/\/$/, '') : null;
  const lettered = (m: SystemMail): SystemMail => asLetters(m, { sealUrl: letterHome ? `${letterHome}/assets/mail-seal.png` : null, home: letterHome ? `${letterHome}/app` : null });
  const systemMail: SystemMail | null = overrides?.systemMail ?? (systemSmtp ? lettered(firstThatSends([
    { name: 'mailbox', mailer: mailboxSystemMailer(systemSmtp.from, () => systemMailboxTransport()) },
    { name: 'smtp', mailer: systemMailer(systemSmtp) },
  ])) : null);
  /**
   * MAIL (decision 36) — the mail strangers cause (sign-in codes, reset links,
   * owner alerts) leaves through a dedicated HTTPS sender when the operator set
   * one, under daily caps per address and for the installation (0112); the
   * operator's own mailbox then carries operator mail only. Unset, both go as
   * before, through `systemMail` — capped all the same. A test's own sender
   * (`overrides.systemMail`) is used as given.
   */
  const dedicatedConfig = httpsMailConfigFrom(process.env);
  const dedicatedMail = dedicatedConfig ? lettered(httpsSystemMailer(dedicatedConfig)) : null;
  const mailCaps = mailCapsFrom(process.env);
  const strangerMail = overrides?.systemMail ? null : (dedicatedMail ?? systemMail);
  const codeMail: SystemMail | null = overrides?.systemMail
    ?? (strangerMail ? cappedMail(strangerMail, (to) => claimMailSend(db, 'code', to, mailCaps.code)) : null);
  const alertMail: SystemMail | null = overrides?.systemMail
    ?? (strangerMail ? cappedMail(strangerMail, (to) => claimMailSend(db, 'alert', to, mailCaps.alert)) : null);
  // Jury fix C0 — the operator's alerts: the operator's mailbox first, then the dedicated sender (capped as alerts).
  const operatorMail: SystemMail | null = overrides?.systemMail ? systemMail
    : operatorAlertMail(systemMail, dedicatedConfig && dedicatedMail && alertMail ? { name: MAIL_PROVIDER_NAMES[dedicatedConfig.provider], mailer: alertMail } : null);
  /**
   * BOT (decision 36) — a bot check before any sign-up code is sent, from three
   * variables or none. Without one, open sign-up reads as invite (in the app,
   * on every request, whichever switch asked for open); the boot says so.
   */
  const botCheck = overrides?.botCheck ?? (() => { const c = botCheckConfigFrom(process.env); return c ? botCheckFrom(c) : null; })();
  /**
   * BILL (0117) — Stripe, from STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET, both
   * or none. Unset (today): Billing says payments are not set up, no card is
   * taken, nothing is charged, and nobody is held for it.
   */
  const stripe = overrides?.stripe ?? (() => {
    const c = stripeConfigFrom(process.env);
    return c ? { client: stripeClient(c), webhookSecret: c.webhookSecret } : null;
  })();
  const stripeConnect = overrides?.stripeConnect === undefined ? (()=>{const config=connectConfigFrom(process.env);return config?{config,client:connectClient(config)}:null;})() : overrides.stripeConnect;
  if (!botCheck && signupModeFrom(process.env['SIGNUP_MODE']) === 'open') {
    console.warn('SIGNUP_MODE=open needs a bot check (BOT_CHECK_PROVIDER, BOT_CHECK_SITE_KEY, BOT_CHECK_SECRET): until one is set, sign-up reads as invite.');
  }
  /**
   * C9 — Instagram and Messenger, when this installation has a Page.
   *
   * Both ride the Meta app that WhatsApp already uses: the same app secret
   * signs their webhooks, and one Page access token authorises the Page and the
   * Instagram account connected to it. Absent, they are simply not built, and
   * the channels page says they are not connected — the same honest absence as
   * a missing mail app.
   */
  const pageToken = process.env['META_PAGE_ACCESS_TOKEN']?.trim();
  const pageId = process.env['META_PAGE_ID']?.trim();
  const igAccountId = process.env['META_IG_ACCOUNT_ID']?.trim();
  // These two may live in their own Meta app, which signs with its own secret.
  const socialSecret = socialAppSecret(process.env, cfg.META_APP_SECRET);
  const metaMessaging = socialSecret && pageToken
    ? {
      ...(pageId ? {
        messenger: messengerAdapter({
          accountId: pageId, accessToken: pageToken,
          appSecret: socialSecret, graphVersion: cfg.META_GRAPH_API_VERSION,
          ...(overrides?.metaFetch ? { fetchImpl: overrides.metaFetch } : {}),
        }),
      } : {}),
      // Instagram replies leave through the Page, so the Page id is needed too.
      ...(igAccountId && pageId ? {
        instagram: instagramAdapter({
          pageId, accessToken: pageToken,
          appSecret: socialSecret, graphVersion: cfg.META_GRAPH_API_VERSION,
          ...(overrides?.metaFetch ? { fetchImpl: overrides.metaFetch } : {}),
        }),
      } : {}),
    }
    : {};

  /**
   * What this installation can carry. WhatsApp is here when a provider is
   * selected (or a test injected one); Instagram and Messenger when the host
   * configured the Page. Deployment mode is the case where this is EMPTY — and
   * only that case. Until 2026-09-17 it was "no WhatsApp provider", which
   * silently swallowed the two channels a factory can have while Meta still
   * withholds its number: the Page token was set, the routes were never
   * mounted, and Meta's verification failed against a 404.
   */
  /**
   * C10 — the login a business connects its OWN Page with: the social app's id
   * and a login configuration, beside the secret that already signs webhooks.
   * With it, the two webhook routes are mounted for the app secret alone — a
   * Page connected through the dialog must be able to deliver before any
   * account is in the environment. The environment's account, when set, stays
   * the answer for a business that connected nothing: this one, today.
   */
  const metaLogin = metaLoginFrom(process.env, socialSecret);
  // WA — Embedded Signup, through the WhatsApp app (its secret signs /webhook/whatsapp).
  const waLogin = waLoginFrom(process.env, cfg.META_APP_SECRET);
  const metaFetch: MetaFetch = overrides?.metaFetch ?? (fetch as unknown as MetaFetch);
  // 0238 — ad spend: its own login configuration (`ads_read` only), or nothing at all.
  const adsLogin = adsLoginFrom(process.env, socialSecret);
  const adsFetch: AdsFetch = overrides?.adsFetch ?? (fetch as unknown as AdsFetch);
  const socialIngress: Partial<Record<'instagram' | 'messenger', ChannelAdapter>> =
    socialSecret && (metaLogin !== null || Object.keys(metaMessaging).length > 0)
      ? {
        // With no account in the environment these verify and parse only: a
        // send through them would be refused by Meta, and nothing routes a
        // send here — `adaptersFor` answers with the business's own account.
        instagram: metaMessaging.instagram ?? instagramAdapter({
          pageId: '', accessToken: '', appSecret: socialSecret, graphVersion: cfg.META_GRAPH_API_VERSION, fetchImpl: metaFetch,
        }),
        messenger: metaMessaging.messenger ?? messengerAdapter({
          accountId: '', accessToken: '', appSecret: socialSecret, graphVersion: cfg.META_GRAPH_API_VERSION, fetchImpl: metaFetch,
        }),
      }
      : {};

  /**
   * S7 — Telegram: Nomi's one bot for every business (the owner's choice, 2026-10-22), from the environment, and only
   * while the privacy page names Telegram (D18). A business turns it on and shares its own start link.
   */
  const telegramBot = recipientNamed('telegram') ? telegramFrom(process.env, overrides?.telegramFetch) : null;
  /**
   * 0215 — TikTok direct messages (docs/guides/TIKTOK-CHANNEL.md, surface A): the installation's developer app, from the
   * environment, and only while the privacy page names TikTok (D18). Each business connects its own account; the app's
   * secret checks every delivery to /webhook/tiktok.
   */
  const tiktokApp: TikTokApp | null = overrides?.tiktok?.app ?? (recipientNamed('tiktok') ? tiktokAppFrom(process.env) : null);
  const tiktokFetch: TikTokFetch = overrides?.tiktok?.fetch ?? (fetch as unknown as TikTokFetch);
  const tiktokIngress = tiktokApp ? tiktokIngressAdapter(tiktokApp.appSecret) : null;
  /**
   * Rule 201 — TikTok Shop chat (docs/guides/TIKTOK-CHANNEL.md, surface B): the installation's Partner Center app, from
   * the environment, and only while the privacy page names TikTok Shop (D18). Each business connects its own shop; the
   * app's key and secret check every delivery to /webhook/tiktok-shop.
   */
  const tiktokShopApp: TikTokShopApp | null = overrides?.tiktokShop?.app ?? (recipientNamed('tiktokShop') ? tiktokShopAppFrom(process.env) : null);
  const tiktokShopFetch: TikTokShopFetch = overrides?.tiktokShop?.fetch ?? (fetch as unknown as TikTokShopFetch);
  const tiktokShopIngress = tiktokShopApp ? tiktokShopIngressAdapter(tiktokShopApp) : null;

  const whatsappHere = overrides?.adapter !== undefined || cfg.provider !== 'disabled';
  const channelsHere: readonly string[] = [
    ...(whatsappHere ? ['whatsapp'] : []),
    ...Object.keys(socialIngress),
    ...(telegramBot ? ['telegram'] : []),
    ...(tiktokIngress ? ['tiktok'] : []),
    ...(tiktokShopIngress ? ['tiktok_shop'] : []),
  ];

  const webSessionSecret = createHmac('sha256', cfg.CREDENTIAL_KEY).update('yf-web-session').digest('hex');
  /**
   * C6 — this installation's own OAuth apps. Each provider needs BOTH its id and
   * its secret; half a pair is not configured, and says so at boot rather than
   * sending her to a provider page that will refuse the app.
   */
  const oauthClients = oauthClientsFrom(process.env);
  /**
   * PWR2 — what a mailbox send needs, made HERE, before the deployment-mode
   * return below. They were made after it, so an installation with no messaging
   * channel yet answered every system mail's mailbox try with "Cannot access
   * 'credentialKey' before initialization": sign-in codes and reset links could
   * leave only by SMTP, which the host blocks. Found by
   * tests/integration/password-reset-mailbox.test.ts.
   */
  const credentialKey = deriveKey(cfg.CREDENTIAL_KEY);
  const oauthFetch = fetch as unknown as OAuthFetch;
  // Rule 202 — a shop's own Yonyou (calls only to Yonyou's own https hosts, yonyouOwn) and Kingdee (the public-internet
  // post: never a private address). Each wired only once the privacy page names it AND its switch (YONYOU_BOOKS /
  // KINGDEE_BOOKS) is set; until named, D18 refuses the switch at boot.
  const chinaLedgersOf = () => {
    const yonyou = recipientNamed('yonyou') && process.env['YONYOU_BOOKS']?.trim() ? { yonyou: { fetch: oauthFetch } } : {};
    const kingdee = recipientNamed('kingdee') && process.env['KINGDEE_BOOKS']?.trim() ? { kingdee: { post: publicPost } } : {};
    return 'yonyou' in yonyou || 'kingdee' in kingdee ? { chinaLedgers: { ...yonyou, ...kingdee } } : {};
  };
  const tokenCache = new Map<string, { token: string; until: number }>();
  const mailSenders = { google: gmailSender(oauthFetch), microsoft: graphSender(oauthFetch) };

  const TEMPLATE_STATE = templateState({
    providerConfigured: cfg.provider !== 'disabled',
    approvedTemplates: parseApprovedTemplates(process.env['META_TEMPLATE_NAMES']),
  });
  // N6a — one provider for every model-backed part of this process.
  const llm = llmProviderFrom(process.env, cfg.ANTHROPIC_API_KEY);
  if (llm.name === 'custom') console.log(`Model provider: ${new URL(llm.baseURL!).host} · ${llm.model}`);
  // The privacy page names this company. Derived here, from the same provider
  // the model client is built from, so the two can never disagree again.
  // 0166 — and the fallback, while failing over to it is switched on: a reply may be drafted there.
  const fallbackLlm = llmFallbackFrom(process.env);
  const legalFacts = {
    processor: aiProcessor(llm.baseURL), hosting: HOSTING,
    ...(fallbackSwitchedOn(process.env, fallbackLlm) && fallbackLlm ? { fallback: aiProcessor(fallbackLlm.baseURL) } : {}),
    // S7 — Telegram, while Nomi's bot is on here (named whenever it is: recipients.ts).
    ...((process.env['TELEGRAM_BOT_TOKEN'] ?? '').trim() ? { telegram: true } : {}),
    // 0215 — TikTok is named only where this installation has the app (and only once the page names it: D18).
    ...(tiktokApp ? { tiktok: true } : {}),
    // Rule 201 — TikTok Shop, the same way.
    ...(tiktokShopApp ? { tiktokShop: true } : {}),
    // MAIL — the dedicated sender, named by the provider that carries the codes, links and owner alerts (D18).
    ...(dedicatedConfig && !overrides?.systemMail ? { mailSender: MAIL_PROVIDER_NAMES[dedicatedConfig.provider] } : {}),
  };
  console.log(`Privacy page names: ${processorForLog(legalFacts.processor)} · hosted on ${processorForLog(HOSTING)}${legalFacts.mailSender ? ` · Nomi's mail by ${legalFacts.mailSender}` : ''}`);
  // The owner's decision at the Phase 4 gate (2026-10-14): the legal pages name who runs Nomi before any real business
  // uses it. The name is not logged; only whether one is set.
  console.log(cfg.OPERATOR_PERSON?.trim() ? 'Legal pages name who runs Nomi (OPERATOR_PERSON).'
    : 'Legal pages name nobody as running Nomi: OPERATOR_PERSON is unset.');
  if (legalFacts.processor.country === null) {
    console.warn(`Model provider ${legalFacts.processor.name} is not a host this build can name a country for — the privacy page will not state where messages are processed.`);
  }
  // M37 — the page reader, wired at the production entrypoint. A feature whose
  // tests pass is not built; a feature a route reaches is. Absent key → absent
  // port → the photo path refuses and says so, which is the designed state.
  const pageTranscriber = anthropicPageTranscriber(modelClient(watch.observe), llm.model, requestExtrasFor(llm));
  // D6 — a receipt, invoice or bill read for the books, on the same provider (a draft at most, never posted).
  const documentReader = anthropicDocumentReader(modelClient(watch.observe), llm.model, requestExtrasFor(llm));
  // EXT — the closer reading of a list's lines, on the same provider.
  const catalogExtractor = anthropicCatalogExtractor(modelClient(watch.observe), llm.model, requestExtrasFor(llm));
  // EXT — a page of her site read into facts she ticks.
  const pageFactsReader = anthropicPageFactsReader(modelClient(watch.observe), llm.model, requestExtrasFor(llm));
  // G10 — a draft in a language its owner may not read, translated on request (never sent).
  const draftTranslator = overrides?.draftTranslator ?? anthropicDraftTranslator(modelClient(watch.observe), llm.model, requestExtrasFor(llm));
  // H4 (jury fix) — the reply box's tools: warmer, shorter, more formal, the customer's language, written out (never sent).
  const replyRewriter = overrides?.replyRewriter ?? anthropicReplyRewriter(modelClient(watch.observe), llm.model, requestExtrasFor(llm));
  // THE ADVISOR BATCH — the owner's advisor: the same provider the assistant uses (the privacy page says so),
  // and its own small pool, read-only at the server, the only database it is given.
  const advisorModel = overrides?.advisorModel ?? anthropicAdvisorModel(modelClient(watch.observe), llm.model, requestExtrasFor(llm));
  const advisorDb = createReadOnlyDb(cfg.DATABASE_URL);
  // Block G (0255) — the assistant in the team's own Telegram groups: a write read into its parts, a notes recap.
  const teamGroupModel = overrides?.teamGroupModel ?? anthropicTeamGroupModel(modelClient(watch.observe), llm.model, requestExtrasFor(llm));
  // Block 3 PR 4 — "Suggest a reply": the turn's own analyser and writer, asked for the person holding a conversation, in a
  // transaction that is rolled back (src/pipeline/suggestReply.ts). The words are handed back; nothing is sent.
  const suggestModels = {
    analyzer: overrides?.models?.analyzer ?? anthropicAnalyzer(modelClient(watch.observe), llm.model, requestExtrasFor(llm)),
    replyWriter: overrides?.models?.replyWriter ?? anthropicReplyWriter(modelClient(watch.observe), llm.model, requestExtrasFor(llm)),
  };
  // THE ADVISOR'S MEMORY (0130; D8) — the key its history is sealed with. Missing or wrong, the advisor answers
  // as ever and nothing is kept: said once here, never a reason not to start. Proven by a round trip, and the
  // rows a rotation has not yet reached are counted (never opened).
  const advisorKeys = advisorKeysFrom(process.env);
  {
    const probe = sealAdvisor(advisorKeys, 'advisor-key-check');
    const works = !!probe && openAdvisor(advisorKeys, probe.ciphertext, probe.sealedWith)?.plain === 'advisor-key-check';
    if (!works) {
      console.warn(`[advisor] ADVISOR_KEY is ${advisorKeys.problem === 'shape' ? 'not a 64-hex key' : 'not set'}: the advisor answers, and nothing is kept`);
    } else {
      const census = await sql<{ sealed_with: string; rows: string }>`select sealed_with, rows::text as rows from advisor_seal_census()`
        .execute(db).then((r) => r.rows).catch(() => []);
      const behind = census.filter((c) => c.sealed_with !== advisorKeys.current?.id).reduce((n, c) => n + Number(c.rows), 0);
      if (behind > 0) console.log(`[advisor] ${behind} stored row(s) still sealed with an earlier key: each is sealed again when it is opened; keep ADVISOR_KEY_PREVIOUS set until none are left`);
    }
  }
  // 0130 — each person's own advisor history, on the app's pool (row security by workspace and person), the
  // only thing that writes or opens it. Handed to the advisor's routes as a port, never as a pool.
  const advisorHistory = advisorMemory(db, advisorKeys);
  // A4 (0174) — where the workspaces' papers live: DOCUMENT_STORES, read once. A map that cannot be read stops the boot
  // here, by name, rather than refusing the first upload later.
  const documentStores = documentStoresFrom(process.env, credentialKey);
  // G5b — phone alerts: the installation's VAPID pair (pasted by the operator),
  // and the way out to a push service. Unset: no phone alerts, and the page says so.
  const vapid = vapidFrom(process.env);
  if (!vapid) console.warn('Phone alerts are off: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT are not all set (docs/operations/env-checklist.md).');
  const pushOut = vapid ? {
    keys: vapid,
    fetch: overrides?.pushFetch ?? publicPush,
  } : null;
  /** S7 — the chat page's way in, set once the ingress exists (messaging path only; deployment mode has none). */
  let ingestWebChat: ((e: InboundMessageEvent) => Promise<'new' | 'duplicate' | 'refused'>) | null = null;
  const mountCommandCenter = (a: FastifyInstance) => {
    registerWebApp(a, {
      db,
      pageTranscriber,
      ...(ingestWebChat ? { chatIngest: ingestWebChat } : {}),
      ...(telegramBot && ingestWebChat ? { telegramBot: { username: telegramBot.username } } : {}),
      ...(telegramBot ? { teamGroupsBot: { username: telegramBot.username } } : {}),
      documentReader,
      // EXT — a PDF is offered only where the provider reads documents (Anthropic's does;
      // this installation's custom provider answered one with nothing, 2026-10-01).
      // EXT — a PDF is offered only where the provider reads documents: Anthropic's own, and (Block 1 #3, 2026-11-06) the
      // OpenAI format, where it travels as the chat format's `file` part (`toChatCompletion`). Any other address: refused.
      pdfReadable: llm.name === 'anthropic' || speaksOpenAi(llm.baseURL),
      catalogExtractor,
      pageFactsReader,
      draftTranslator,
      replyRewriter,
      advisorDb,
      advisorModel,
      advisorMemory: advisorHistory,
      // Rule 192 — the book of workspaces' own keys: a key saved or removed on Billing is used at once here.
      ownKeys,
      documents: documentStores,
      advisorProvider: { name: legalFacts.processor.name, model: llm.model },
      sessionSecret: webSessionSecret,
      accessCode: ownerAccessCode,
      businessId: PILOT_BUSINESS_ID,
      // A1 — who may create a workspace here. Unset is 'invite'.
      signupMode: signupModeFrom(process.env['SIGNUP_MODE']),
      // G1 — the cohort cap, counted in the database; unset: no cap.
      signupCap: signupCapFrom(process.env['SIGNUP_CAP']),
      // The EU, the EEA and the UK wait at sign-up until the owner sets EU_UK_SIGNUP=open (LAUNCH-CHECKLIST).
      euUkSignupOpen: euUkSignupOpenFrom(process.env['EU_UK_SIGNUP']),
      // A3 — the installation's own sender. Unset, nothing ever asks for a code.
      systemMail,
      // MAIL — codes and reset links by the sender strangers' mail uses.
      codeMail,
      // BOT — the check before a sign-up code, and the database's limits on the door (0114).
      botCheck,
      signupGuard: overrides?.signupGuard === undefined ? SIGNUP_GUARD : overrides.signupGuard,
      // BILL — the payment provider; null until the owner pastes its keys.
      stripe,
      stripeConnect,
      kickStripePayments:async(businessId)=>{await boss.send(QUEUES.stripePayments,{businessId},{singletonKey:businessId});},
      templateState: TEMPLATE_STATE,
      ...(overrides?.autonomyReleased ? { autonomyReleased: overrides.autonomyReleased } : {}),
      // G11 — so the owner's copy of a proof link is one she can send.
      publicBaseUrl: cfg.PUBLIC_BASE_URL ?? null,
      // Rule 182 — the Shopify app whose theme embed carries the website chat, where this installation has one. Rule 194:
      // one Shopify app does both (the owner, 2026-12-15), so without SHOPIFY_EMBED_APP it is the connecting app.
      shopifyEmbedApp: cfg.SHOPIFY_EMBED_APP ?? shopifyAppFrom(process.env)?.clientId ?? null,
      // Rule 194 — this installation's own Shopify app: connecting a store is one button. Absent, the pasted ways.
      shopifyApp: overrides?.shopifyApp !== undefined ? overrides.shopifyApp : shopifyAppFrom(process.env),
      // Phase 5 — which hosts are the public site (nomidoes.com).
      siteHosts: parseSiteHosts(cfg.SITE_HOSTS),
      // G13 — the same fetcher the worker hears with, so she can play a note.
      // Rule 167 — and a Telegram, Instagram or Messenger note by its channel's handle.
      ...(routeChannelMedia(mediaPorts.channel?.audio, mediaPorts.audio) ? { audio: routeChannelMedia(mediaPorts.channel?.audio, mediaPorts.audio)! } : {}),
      // CC-10 — a crashed page is written down, and the operator hears of it.
      reportError: errors.report,
      // G5b — the phone alerts' keys, for the page that turns them on and its test.
      push: pushOut,
      // CH4 — where Nomi stands with Meta, said on Channels (the operator's variable).
      metaReview: metaReviewFrom(process.env),
      // V1-006 — the component gallery, for a local instance only (the run-nomi smoke script sets it).
      componentGallery: process.env['COMPONENT_GALLERY'] === 'on',
      splitToday: process.env['SPLIT_TODAY'] === 'on',
      kickAnswer: (businessId, conversationId, messageId, text) =>
        boss.send(QUEUES.inbound, {
          businessId, conversationId, messageId, text, answerOnly: true,
        } satisfies InboundJob, { retryLimit: 1, group: inboundGroup(businessId) }).then(() => undefined),
    // M40.1 — the real resolver. `SENDING_SPF_INCLUDE` names a sending
    // provider's SPF mechanism explicitly; unset, the check requires the one
    // belonging to the mailbox she connected (C6), and with neither it cannot
    // confirm authorisation and says so, which refuses rather than assumes.
    resolveDns: resolveSendingRecords,
    sendingInclude: process.env['SENDING_SPF_INCLUDE'] ?? null,
    // M40.2 — absent mounts no webhook, exactly as an absent WhatsApp provider
    // mounts none. There is nothing to verify a caller with.
    emailWebhookSecret: process.env['EMAIL_WEBHOOK_SECRET'] ?? null,
    // G3 — the number "Connect this number" connects, from the validated
    // config. Only Meta names one; without it the page shows the guide.
    connectableNumber: cfg.provider === 'meta' ? (cfg.META_WHATSAPP_PHONE_NUMBER_ID ?? null) : null,
    // C5 — her connector keys are encrypted with the same key as every other
    // credential; Apollo is built from her key per request, never held.
    credentialKey: deriveKey(cfg.CREDENTIAL_KEY),
    // 5.5 — a test's Shopify: the connect page and the product import ask through it.
    ...(overrides?.shopifyTransport ? { shopifyTransport: overrides.shopifyTransport } : {}),
    // D18 — Apollo receives prospect searches: wired only once the privacy page names it.
    ...(recipientNamed('apollo') ? { prospectSourceFor: (apiKey: string) => apolloSource({ apiKey }) } : {}),
    // C6 — connecting her mailbox; the redirect goes back to PUBLIC_BASE_URL.
    oauthClients,
    // B3 — the books in the owner's Google Sheets: the installation's own Google client (drive.file only), wired only
    // once the privacy page names Google Sheets (D18 stops the boot before that).
    ...(recipientNamed('googleSheets') && process.env['SHEETS_CLIENT_ID']?.trim() && process.env['SHEETS_CLIENT_SECRET']?.trim()
      ? { sheetsClient: { clientId: process.env['SHEETS_CLIENT_ID'].trim(), clientSecret: process.env['SHEETS_CLIENT_SECRET'].trim() } } : {}),
    // D8 — the shop's own Xero: the installation's Xero client, wired only once the privacy page names Xero (D18
    // stops the boot before that).
    ...(recipientNamed('xero') && process.env['XERO_CLIENT_ID']?.trim() && process.env['XERO_CLIENT_SECRET']?.trim()
      ? { xeroClient: { clientId: process.env['XERO_CLIENT_ID'].trim(), clientSecret: process.env['XERO_CLIENT_SECRET'].trim() } } : {}),
    // D9 — the shop's own QuickBooks: the installation's Intuit client, wired only once the privacy page names Intuit.
    ...(recipientNamed('intuit') && process.env['QBO_CLIENT_ID']?.trim() && process.env['QBO_CLIENT_SECRET']?.trim()
      ? { qboClient: { clientId: process.env['QBO_CLIENT_ID'].trim(), clientSecret: process.env['QBO_CLIENT_SECRET'].trim() } } : {}),
    // Rule 202 — a shop's own Yonyou and Kingdee, each offered only once the privacy page names it and its switch is set.
    ...chinaLedgersOf(),
    // C9 — the accounts buyers write to, when the host configured them.
    instagramAccountId: igAccountId ?? null,
    messengerPageId: pageId ?? null,
    // C10 — the login a business connects its OWN Page with, and what it takes
    // to finish the connection when Meta sends her back.
    metaLogin,
    metaCommentsConfigId: commentsConfigId(process.env),
    adsLogin,
    adsFetch,
    metaConnect: {
      db, credentialKey: deriveKey(cfg.CREDENTIAL_KEY), login: metaLogin,
      fetchImpl: metaFetch, graphVersion: cfg.META_GRAPH_API_VERSION,
    },
    // 0215 — a business connects its OWN TikTok account (Business Messaging), when this installation has the app.
    ...(tiktokApp ? { tiktokConnect: { db, credentialKey: deriveKey(cfg.CREDENTIAL_KEY), app: tiktokApp, fetchImpl: tiktokFetch } } : {}),
    // Rule 201 — and its OWN TikTok Shop, when this installation has the Partner Center app.
    ...(tiktokShopApp ? { tiktokShopConnect: { db, credentialKey: deriveKey(cfg.CREDENTIAL_KEY), app: tiktokShopApp, fetchImpl: tiktokShopFetch } } : {}),
    // WA — a business connects its OWN WhatsApp number (Embedded Signup).
    waLogin,
    waConnect: {
      db, credentialKey: deriveKey(cfg.CREDENTIAL_KEY), login: waLogin,
      fetchImpl: metaFetch, graphVersion: cfg.META_GRAPH_API_VERSION,
      installationWabaId: cfg.META_WHATSAPP_BUSINESS_ACCOUNT_ID ?? null,
    },
    // WA — and plays back a voice note with that number's own token.
    audioFor: async (businessIdRaw: string) => {
      const b = parseBusinessId(businessIdRaw);
      const own = b.ok ? (await mediaPorts.ownMedia?.({ db, businessId: b.value }))?.audio : undefined;
      // Rule 167 — a business's own WhatsApp fetcher knows nothing of a Telegram or Meta handle.
      return own ? routeChannelMedia(mediaPorts.channel?.audio, own) : undefined;
    },
    // Her own mail server (SMTP), so the accounts page can say what actually sends.
    smtpFrom: smtpConfig?.from ?? null,
      employeeName: process.env['EMPLOYEE_NAME'] ?? 'Nomi',
      // Named on /privacy and /data-deletion; absent, those pages say to write
      // to the business from the account you used.
      legalContact: cfg.LEGAL_CONTACT_EMAIL ?? null,
      // Phase 4 gate (2026-10-14) — who "we" means on the legal pages until the company exists.
      operatorPerson: cfg.OPERATOR_PERSON?.trim() || null,
      // Rule 195 — the commit the operator console shows as running.
      runningCommit: process.env['RAILWAY_GIT_COMMIT_SHA']?.trim() || null,
      legalFacts,
      // The mark is the default; an operator who sets EMPLOYEE_AVATAR still gets
      // their emoji, unchanged. The small cut, because the header avatar is 30px.
      // V1 step three — no face in the header: the assistant is named, never drawn.
      // EMPLOYEE_AVATAR is no longer read.

      provider: cfg.provider,
      // Whether anything queued from these pages will leave: the outbound
      // worker runs whenever some channel is here, WhatsApp or not.
      messagingEnabled: channelsHere.length > 0,
      secureCookie: process.env['NODE_ENV'] === 'production',
      // The EXISTING outbound path — the same QUEUES.outbound worker the turn
      // pipeline uses. applyOwnerCommand (inbox actions) sends through this.
      // 0136 — every kick is a person's act (a draft sent, an order confirmed): approved.
      // Audit batch 1 (B7, B8) — IN THE DECISION'S OWN TRANSACTION: the reply's row and the drive's job commit with
      // the draft marked sent, or none of them does. A queue that failed after the commit left a draft "sent" that
      // nothing would send and nobody could approve again; and the row, written once here, is never mistaken for a
      // retried job's — two identical replies approved minutes apart both go.
      kickOutbound: async (businessId, conversationId, reply, asks, notice, tx, quoteId) => {
        const bid = parseBusinessId(businessId);
        if (!bid.ok) throw new Error('kickOutbound: not a business id');
        await enqueueOutboundRow(tx, bid.value, conversationId, reply, 'employee', null, asks ?? null,
          notice === 'opt_out' || notice === 'handoff' ? notice : null, true, null, false, quoteId ?? null);
        await boss.send(QUEUES.outbound, { businessId, conversationId }, { singletonKey: conversationId, db: txDatabase(tx) });
      },
      // M16.1: bare re-drive tick — delivers an owner takeover reply through the
      // SAME outbound worker (no second send path).
      // 0230 — a check's job, from the route that staged the change.
      kickCaseCheck: async (businessId, checkId) => { await boss.send(QUEUES.caseChecks, { businessId, checkId }); },
      suggestReply: (businessId, conversationId) => {
        const b = parseBusinessId(businessId);
        return b.ok ? suggestReply({ db, businessId: b.value, conversationId, models: suggestModels, publicBaseUrl: cfg.PUBLIC_BASE_URL ?? null })
          : Promise.resolve({ ok: false as const, reason: 'not_found' as const });
      },
      // Jury fix D9 — "Ask it as a customer": the same models as Suggest a reply, the turn rolled back, nothing sent.
      askAsCustomer: (businessId, question) => {
        const b = parseBusinessId(businessId);
        return b.ok ? askAsCustomer({ db, businessId: b.value, question, models: suggestModels, publicBaseUrl: cfg.PUBLIC_BASE_URL ?? null })
          : Promise.resolve({ ok: false as const, question, reason: 'unavailable' as const });
      },
      // Jury fix J4 — the free first look: the same models, every turn and the pasted products rolled back.
      firstLook: (businessId, input) => {
        const b = parseBusinessId(businessId);
        return b.ok ? firstLook({ db, businessId: b.value, models: suggestModels, publicBaseUrl: cfg.PUBLIC_BASE_URL ?? null }, input)
          : Promise.resolve({ ok: false as const, reason: 'unavailable' as const });
      },
      kickDrive: async (businessId, conversationId) => {
        await boss.send(QUEUES.outbound, { businessId, conversationId },
          { singletonKey: conversationId });
      },
      // 5.4 — the owner's private reply to a comment: its row and the drive's job commit together.
      queueOutboundDrive: async (tx, businessId, conversationId) => {
        await boss.send(QUEUES.outbound, { businessId, conversationId }, { singletonKey: conversationId, db: txDatabase(tx) });
      },
      // P3 — a practice message joins the SAME inbound queue a customer's does.
      enqueueInbound: (job) => enqueueInbound(boss, job),
    });
  };

  let closing = false;
  let stopping: StopClock | null = null;
  /** The minute's sweep gives way to the next minute, and looks up few domains at a time. */
  const SWEEP_BUDGET_MS = 40_000;
  const DOMAIN_CHECKS_PER_SWEEP = 3;
  // E1 — an inbox read is a handful of calls to Google. Same discipline as a
  // domain check: a few a minute, so one slow mailbox never costs the sends.
  const INBOX_READS_PER_SWEEP = 3;
  const inboxSeen = new Map<string, InboxSeen>();
  const finalize = (a: FastifyInstance): Production => ({
    app: a, db, boss, ownerAccessCode, ownerAccessCodeGenerated: !process.env['OWNER_ACCESS_CODE'], primaryModel,
    channels: channelsHere, reportError: errors.report,
    // 0217 — the operator's mailbox is asked only where the operator's mail leaves through one (SYSTEM_SMTP_*).
    alarms: () => alarmReasons(db, { operatorBusinessId: PILOT_BUSINESS_ID, operatorMailbox: systemSmtp !== null }),
    leftBehind: () => stopping?.leftBehind() ?? Promise.resolve(),
    async close() {
      if (closing) return;
      closing = true;
      // PROGRESS "A flake to watch" (2026-10-30) — the stop, measured: each step's time, and what was still
      // running when it began. Said only when the stop is slow, and while a step is still waiting.
      const stop = stopClock({ running: () => runningJobs(boss), pools: () => ({ app: poolState(db), advisor: poolState(advisorDb) }) });
      stopping = stop;
      // 0. CC-10 — the heartbeat first: a tick between the server closing and
      //    the workers stopping would find no /health and report a deploy as
      //    an outage. (No heartbeat worker here: a no-op.)
      //    Each step has a limit, 42 s in all: a job or a connection that never comes back cannot hold a stop for ever
      //    (a deploy's SIGTERM ends the process at 10 s whatever happens here).
      await stop.step('heartbeat', () => boss.offWork(QUEUES.heartbeat).catch(() => {}), 1_000);
      await stop.step('server', () => a.close(), 5_000);                         // 1. stop accepting requests
      await stop.step('workers', () => boss.stop().catch(() => {}), 32_000);     // 2–3. stop workers + pg-boss (its own wait for running jobs is 30 s)
      await stop.step('pool', () => db.destroy().catch(() => {}), 2_000);        // 5. release the pool
      await stop.step('advisor pool', () => advisorDb.destroy().catch(() => {}), 2_000);   // …and the advisor's
      stop.done();
    },
  });

  // Outbound drive: consumes both reply jobs (from turn effects) and bare
  // re-drive ticks (from status webhooks / wait-recheck).
  // 0080 — `asks`: the question the reply asks, written on its outbound row.
  type DriveJob = { businessId: string; conversationId: string; reply?: string; asks?: PendingQuestion | null; notice?: 'handoff' | 'opt_out' | null; approved?: boolean;
    /** 0224 — the quote whose figure a turn's reply carries, if any (set with `reply`). */
    quoteId?: string | null };
  type Drivers = { adapter?: ChannelAdapter; adapters?: AdapterFor; mailHeaders?: MailHeadersFor; mediaOrigin?: string | null; documentBytes?: (url: string) => Promise<MailAttachment | null> };
  /**
   * P3 — PRACTICE'S SENDS (docs/architecture/PRACTICE.md). A practice copy's replies go
   * through this worker and its send gate like anyone's — Stop, the window,
   * the ceiling — and end at the practice adapter, which has no network. It is
   * picked by the BUSINESS: a copy is handed this map and nothing else, never
   * the installation's WhatsApp adapter or an account's Page.
   */
  const practiceChannel = practiceAdapter();
  const practiceDrivers: Drivers = { adapters: (channel) => (channel === PRACTICE_CHANNEL ? practiceChannel : undefined) };
  /** The one outbound handler; `real` gives a real business its adapters, inside the send's own transaction. */
  const driveOutbound = (real: (tx: Tx, businessId: BusinessId) => Promise<Drivers>) =>
    async ([job]: { data: DriveJob }[]): Promise<void> => {
      if (!job) return;
      const businessId = parseBusinessId(job.data.businessId);
      if (!businessId.ok || !job.data.conversationId) return;   // poison: drop

      /*
       * Audit batch 1 (A1) — THE PROVIDER IS CALLED WITH NO TRANSACTION OPEN. It was called inside this one, so a
       * crash or a deploy during the call rolled the row back to 'queued' (or away, with the reply that queued it),
       * the job ran again, and the customer got the reply twice — 0052's 'uncertain' could never be reached. Now:
       * the first transaction queues, decides and marks the row 'sending', and COMMITS; the call is made; a second
       * transaction records the answer. Killed in between, the row stays 'sending', the next tick calls it
       * uncertain, and the owner decides.
       */
      const cid = job.data.conversationId;
      const first = await withTenantTx(db, businessId.value, async (tx) => {
        await lockConversation(tx, cid);
        // P6 — a conversation that is gone (Practice's Start over, an erasure)
        // has nobody to send to: the job asks nothing of anyone.
        if (!(await conversationExists(tx, cid))) return null;
        if (job.data.reply) {
          await enqueueOutboundRow(tx, businessId.value, job.data.conversationId, job.data.reply,
            'employee', null, job.data.asks ?? null,
            // 0135 — only the two notices; anything else a job says is not one.
            job.data.notice === 'opt_out' || job.data.notice === 'handoff' ? job.data.notice : null,
            job.data.approved === true, null, true,
            // 0224 — the quote it carries.
            job.data.quoteId ?? null);
        }
        const store = channelStore(tx, businessId.value, { template: TEMPLATE_STATE });
        const practice = await isPracticeCopy(tx, businessId.value);
        const drivers = practice ? practiceDrivers : await real(tx, businessId.value);
        return { practice, prepared: await prepareConversationOutbound({ store, ...drivers, now: () => new Date() }, cid) };
      });
      if (!first) return;
      let effects: readonly DriveEffect[] = first.prepared.effects;
      const send = first.prepared.send;
      if (send) {
        const result = await callProvider(send);
        const finished = await withTenantTx(db, businessId.value, async (tx) => {
          await lockConversation(tx, cid);
          const store = channelStore(tx, businessId.value, { template: TEMPLATE_STATE });
          const fx = await finishConversationOutbound({ store, now: () => new Date() }, send, result);
          if (send.row.kind === 'comment_private_reply') {
            const commentId = await recordCommentPrivateReply(tx, businessId.value, send.row.id, result, new Date());
            if (commentId) await boss.send(QUEUES.instagramCommentPublic,
              { businessId: businessId.value, commentId }, { db: txDatabase(tx) });
          }
          // The practice customer's phone is the page: a reply accepted is a reply
          // delivered. Recorded through the receipt path a status webhook takes, so
          // the next reply is not held for a receipt that could never come (the
          // sequencer waits up to 90 s for one on Instagram).
          if (first.practice) {
            for (const e of fx) if (e.kind === 'sent') await store.reconcileStatus(e.providerMessageId, 'delivered', null);
          }
          return fx;
        });
        effects = [...effects, ...finished];
      }

      const waiting = effects.find((e) => e.kind === 'waiting');
      // A provider too busy to take it (429, 5xx) is asked again by this job and no other: without it the row said when
      // to try again, and nothing did until the customer happened to write (2026-12-16).
      const retry = effects.find((e) => e.kind === 'retry_scheduled');
      const progressed = effects.some((e) => e.kind === 'sent');
      const comeBackIn = waiting?.kind === 'waiting' ? waiting.recheckInMs : retry?.kind === 'retry_scheduled' ? retry.delayMs : null;
      if (comeBackIn !== null) {
        await boss.send(QUEUES.outbound,
          { businessId: job.data.businessId, conversationId: job.data.conversationId },
          { startAfter: Math.max(1, Math.ceil(comeBackIn / 1000)), singletonKey: job.data.conversationId });
      } else if (progressed) {
        await boss.send(QUEUES.outbound,
          { businessId: job.data.businessId, conversationId: job.data.conversationId },
          { startAfter: 1, singletonKey: job.data.conversationId });
      }
    };

  /**
   * P6 — PRACTICE IS NOT KEPT (0089): once a day, every copy's practice
   * conversations quiet for thirty days are erased — a customer's words put
   * there through "Try it" must not outlive a deletion request by long. In
   * both modes: Practice runs with no channel configured, too.
   */
  const erasePracticeDaily = async (): Promise<void> => {
    // Fixed owner words become drafts, in either mode. No sender or model is passed to this job.
    await boss.schedule(QUEUES.followUpDrafts, '* * * * *', {});
    await boss.work(QUEUES.followUpDrafts, async () => {
      await sweepFollowUpWorkspaces({ db, now: () => new Date() });
    });
    await registerInstagramCommentSweep({db,boss});
    await boss.schedule(QUEUES.practiceExpiry, '40 3 * * *', {} satisfies PracticeExpiryJob);
    await boss.work<PracticeExpiryJob>(QUEUES.practiceExpiry, async () => {
      const n = await expirePractice(db);
      if (n > 0) console.log(`[practice] ${n} practice conversation(s) quiet for thirty days erased`);
    });
    // THE ADVISOR'S MEMORY (0130; D5) — a conversation not opened for twelve months is deleted, once a day,
    // through the same deletion and ledger as every other (`advisor_expire`). Counts only, never words.
    await boss.schedule(QUEUES.advisorExpiry, '50 3 * * *', {});
    await boss.work(QUEUES.advisorExpiry, async () => {
      const n = Number((await sql<{ n: string }>`select advisor_expire()::text as n`.execute(db)).rows[0]?.n ?? 0);
      if (n > 0) console.log(`[advisor] ${n} conversation(s) not opened for twelve months deleted`);
    });
    // Block 4.4 (0232) — a file of customers waiting for Add or Discard is kept seven days at most: every hour, older
    // ones are erased (`expire_contact_imports`). Counts only, never a row's words.
    await boss.schedule(QUEUES.contactImportExpiry, '55 * * * *', {});
    await boss.work(QUEUES.contactImportExpiry, async () => {
      const n = await expireContactImports(db);
      if (n > 0) console.log(`[contacts] ${n} file(s) of customers kept seven days erased`);
    });
    // B5 (0180) — every morning, every connected system (Google Sheets, Odoo, Xero, QuickBooks) is read into the books as the owner's
    // "Read it in" does: entries as drafts, the same change once, a refusal written down for the books' page.
    await boss.schedule(QUEUES.booksRead, '20 5 * * *', {});
    await boss.work(QUEUES.booksRead, async () => {
      const sheetsId = process.env['SHEETS_CLIENT_ID']?.trim(); const sheetsSecret = process.env['SHEETS_CLIENT_SECRET']?.trim();
      const xeroId = process.env['XERO_CLIENT_ID']?.trim(); const xeroSecret = process.env['XERO_CLIENT_SECRET']?.trim();
      const qboId = process.env['QBO_CLIENT_ID']?.trim(); const qboSecret = process.env['QBO_CLIENT_SECRET']?.trim();
      const t = await readEveryConnectedSystem({
        db, credentialKey,
        ...(recipientNamed('googleSheets') && sheetsId && sheetsSecret ? { sheets: { client: { clientId: sheetsId, clientSecret: sheetsSecret }, fetch: oauthFetch } } : {}),
        odoo: { post: publicPost, today: () => new Date().toISOString().slice(0, 10) },
        ...(chinaLedgersOf().chinaLedgers ?? {}),
        ...(recipientNamed('xero') && xeroId && xeroSecret ? { xero: { client: { clientId: xeroId, clientSecret: xeroSecret }, fetch: oauthFetch } } : {}),
        // R4 — a call to Intuit that did not go well is logged with its op, status, error code and intuit_tid, and nothing else
        ...(recipientNamed('intuit') && qboId && qboSecret ? { quickbooks: { client: { clientId: qboId, clientSecret: qboSecret }, fetch: oauthFetch,
          log: (c: QboCall) => { if (c.status === null || c.status >= 300 || c.error !== null) console.warn(`[books] quickbooks call ${JSON.stringify(c)}`); } } } : {}),
      });
      if (t.read + t.refused + t.problems > 0) console.log(`[books] morning read: ${t.read} read, ${t.refused} refused, ${t.problems} with problems`);
    });
    // D10 (0211) — AVIS 24's PERIODS, kept on the set of locks: every hour, each Moroccan workspace whose books have
    // started has any year's lock below its floor raised to it (a period that has just begun closes the oldest). It
    // decides no write: the one predicate stays each year's own lock (books_day_writable).
    await boss.schedule(QUEUES.booksPeriods, '7 * * * *', {});
    await boss.work(QUEUES.booksPeriods, async () => {
      const due = (await sql<{ business_id: string }>`select business_id::text as business_id from books_period_workspaces()`.execute(db)).rows;
      let moved = 0;
      for (const d of due) moved += (await sql<{ n: number }>`select books_roll_periods(${d.business_id}::uuid) as n`.execute(db)).rows[0]?.n ?? 0;
      if (moved > 0) console.log(`[books] periods: ${moved} lock(s) moved on to keep two current periods open`);
    });
    // 0227 (Block 2 PR 3) — every morning, each workspace with a recurring cost due by its own today gets the cost
    // PROPOSED on the Spending page (`spending_proposals`), once per due day; the owner posts or skips it. Nothing posts here.
    // 0230 (Block 3 PR 3) — one job per check: the saved cases run against a staged change before it goes live, each
    // in a rolled-back transaction, each paid for; the owner keeps or reverts on the check's page.
    const checkAnalyzer = overrides?.models?.analyzer ?? anthropicAnalyzer(modelClient(watch.observe), llm.model, requestExtrasFor(llm));
    const checkWriter = overrides?.models?.replyWriter ?? anthropicReplyWriter(modelClient(watch.observe), llm.model, requestExtrasFor(llm));
    await boss.work(QUEUES.caseChecks, async ([job]: { data: { businessId?: string; checkId?: string } }[]) => {
      if (!job) return;
      const b = parseBusinessId(String(job.data.businessId ?? ''));
      if (!b.ok || !/^[0-9a-f-]{36}$/i.test(String(job.data.checkId ?? ''))) return;   // poison: drop
      await runCheck({ db, businessId: b.value, checkId: String(job.data.checkId), models: { analyzer: checkAnalyzer, replyWriter: checkWriter }, publicBaseUrl: cfg.PUBLIC_BASE_URL ?? null });
    });
    // 0238 — every morning, each connected ad account's spend is read from Meta (the last 28 days), only where this
    // installation has the ads login. A read is never retried the same day (its row is written before Meta is asked).
    await boss.schedule(QUEUES.adSpend, AD_SPEND_CRON, {});
    await boss.work(QUEUES.adSpend, async () => {
      const tally = await readAllAdSpend({ db, fetchImpl: adsLogin ? adsFetch : null, credentialKey }, (raw) => {
        const b = parseBusinessId(raw); return b.ok ? b.value : null;
      });
      if (Object.keys(tally).length > 0) console.log(`[ads] spend read: ${JSON.stringify(tally)}`);
    });
    // Rule 166 (0276) — every 30 minutes, each connected Shopify store's own sales since the first of last month, by
    // day and place (online store, point of sale, draft, other), for Today. How many and how much only.
    await boss.schedule(QUEUES.shopifySales, '*/30 * * * *', {});
    await boss.work(QUEUES.shopifySales, async () => {
      const tally = await readAllShopifySales({ db, transport: overrides?.shopifyTransport ?? shopifyTransport, credentialKey, shopifyApp: shopifyAppFrom(process.env) }, (raw) => {
        const b = parseBusinessId(raw); return b.ok ? b.value : null;
      });
      if (Object.keys(tally).some((k) => k !== 'ok')) console.log(`[shopify] sales read: ${JSON.stringify(tally)}`);
    });
    // Rule 175 (0280) — every morning, each site due its weekly look: its approved pages fetched again (free); a page
    // that changed is read again inside the day's allowance, its new lines waiting for the owner's ticks; one e-mail.
    await boss.schedule(QUEUES.siteReread, '50 4 * * *', {});
    await boss.work(QUEUES.siteReread, async () => {
      const t = await lookAtEverySite({
        db, fetcher: publicFetcher, reader: pageFactsReader,
        spent: (businessId, u) => recordSpendAlone(db, businessId, u, { turn: false }),
        alert: async (businessId) => { await sendAlert(boss, { businessId, kind: 'site_changed', conversationId: null }); },
      }, (raw) => { const b = parseBusinessId(raw); return b.ok ? b.value : null; });
      if (t.sites + t.failed > 0) console.log(`[site] weekly look: ${t.sites} site(s), ${t.reread} page(s) read again, ${t.failed} failed`);
    });
    await boss.schedule(QUEUES.spendingProposals, '35 5 * * *', {});
    await boss.work(QUEUES.spendingProposals, async () => {
      const { proposeDue, spendingToday } = await import('./db/booksSpending.js');
      const due = (await sql<{ id: string }>`select spending_due_workspaces((now() + interval '14 hours')::date)::text as id`.execute(db)).rows;
      let made = 0;
      for (const d of due) {
        const b = parseBusinessId(d.id); if (!b.ok) continue;
        made += await withTenantTx(db, b.value, async (tx) => proposeDue(tx, b.value, await spendingToday(tx, b.value)));
      }
      if (made > 0) console.log(`[books] spending: ${made} recurring cost(s) proposed for the owner's tick`);
    });
    // 0212 — THE STALE GRANT: every hour, each QuickBooks, Xero or Google Sheets grant Nomi no longer uses that its system has not
    // confirmed given back is given back again (src/books/staleGrants.ts), until it is, or its life there is over.
    await boss.schedule(QUEUES.booksStaleGrants, '37 * * * *', {});
    await boss.work(QUEUES.booksStaleGrants, async () => {
      const xeroId = process.env['XERO_CLIENT_ID']?.trim(); const xeroSecret = process.env['XERO_CLIENT_SECRET']?.trim();
      const qboId = process.env['QBO_CLIENT_ID']?.trim(); const qboSecret = process.env['QBO_CLIENT_SECRET']?.trim();
      const sheetsId = process.env['SHEETS_CLIENT_ID']?.trim(); const sheetsSecret = process.env['SHEETS_CLIENT_SECRET']?.trim();
      const grantDeps = { db, credentialKey,
        ...(recipientNamed('googleSheets') && sheetsId && sheetsSecret ? { sheets: { client: { clientId: sheetsId, clientSecret: sheetsSecret }, fetch: oauthFetch } } : {}),
        ...(recipientNamed('xero') && xeroId && xeroSecret ? { xero: { client: { clientId: xeroId, clientSecret: xeroSecret }, fetch: oauthFetch } } : {}),
        ...(recipientNamed('intuit') && qboId && qboSecret ? { quickbooks: { client: { clientId: qboId, clientSecret: qboSecret }, fetch: oauthFetch } } : {}) };
      // Rule 204 — a showcase holds no grant anyone gave, so no system is asked to take one back.
      const due = await withoutShowcases(db, (await sql<{ business_id: string }>`select business_id::text as business_id from stale_grant_workspaces()`.execute(db)).rows);
      let given = 0; let left = 0; let ended = 0;
      for (const d of due) {
        const r = await retryStaleGrants(grantDeps, d.business_id, 'nomi');
        given += r.givenBack; left += r.left; ended += r.endedLive.length;
      }
      if (due.length > 0) console.log(`[books] stale grants: ${given} given back, ${left} still open there, ${ended} live connection(s) ended with one`);
    });
    // D1 (0137) — a sign-up never finished is not kept: its form and address go an hour after its code
    // expired. In both modes: sign-up runs with no channel configured, too.
    await boss.schedule(QUEUES.signupExpiry, '45 3 * * *', {});
    await boss.work(QUEUES.signupExpiry, async () => {
      const n = Number((await sql<{ n: string }>`select login_codes_forget()::text as n`.execute(db)).rows[0]?.n ?? 0);
      if (n > 0) console.log(`[signup] ${n} unfinished sign-up(s) forgotten`);
      // D2 (0138) — and the sign-up guard's hashed callers, past two days.
      const c = Number((await sql<{ n: string }>`select signup_throttles_forget()::text as n`.execute(db)).rows[0]?.n ?? 0);
      if (c > 0) console.log(`[signup] ${c} sign-up caller count(s) forgotten`);
      // Phase 1 (0148) — and the sign-up's marks: an attempt's after two days, a workspace's after 180.
      const m = Number((await sql<{ n: string }>`select signup_marks_forget()::text as n`.execute(db)).rows[0]?.n ?? 0);
      if (m > 0) console.log(`[signup] ${m} sign-up mark(s) forgotten`);
      // Homepage V9 (0253) — and the site's trial requests, past 180 days, as the request form promises.
      const r = Number((await sql<{ n: string }>`select site_requests_forget()::text as n`.execute(db)).rows[0]?.n ?? 0);
      if (r > 0) console.log(`[site] ${r} trial request(s) older than 180 days deleted`);
    });
    // D12 (0141) — every erasure's ledger line reaches the operator's mailbox, the copy that outlives a total
    // loss: what the app did not mail at once (the advisor's deletions, the twelve-month expiry, a team member
    // removed, an operator's tool, a mail that failed). Ids only.
    await boss.schedule(QUEUES.erasureMail, '*/15 * * * *', {});
    await boss.work(QUEUES.erasureMail, async () => {
      const n = await mailUnmailedLedger(db, systemMail, cfg.LEGAL_CONTACT_EMAIL ?? null);
      if (n > 0) console.log(`[erasure] ${n} ledger line(s) mailed to the operator`);
    });
  };

  if(stripeConnect){
    await boss.schedule(QUEUES.stripePayments,'*/5 * * * *',{});
    await boss.work<{businessId?:string}>(QUEUES.stripePayments,async jobs=>{
      for(const job of jobs){
        // Rule 204 — Stripe is never asked about a showcase.
        const ids=await withoutShowcases(db,job.data.businessId?[{business_id:job.data.businessId}]:(await sql<{business_id:string}>`select business_id::text from stripe_pending_workspaces()`.execute(db)).rows);
        for(const row of ids){const bid=parseBusinessId(row.business_id);if(bid.ok)await reconcileStripePayments({db,client:stripeConnect.client,live:stripeConnect.config.live,now:()=>new Date(),publicBaseUrl:cfg.PUBLIC_BASE_URL,
          alert:async(b)=>{await sendAlert(boss,{businessId:b,kind:'payment_paid_over',conversationId:null});}},bid.value);}
      }
    });
  }else await boss.unschedule(QUEUES.stripePayments).catch(()=>undefined);

  // DEPLOYMENT MODE: full stack up, NO messaging surface. No adapter, no
  // webhook routes — for hosting before ANY channel is configured. An override
  // adapter (tests) always takes the messaging path so composition stays
  // covered. The outbound worker runs for Practice (P3): a copy's replies reach
  // the practice adapter; anything else queued here is refused
  // `channel_unavailable`, where the owner sees it, since nothing can carry it.
  if (channelsHere.length === 0) {
    await boss.work<DriveJob>(QUEUES.outbound, OUTBOUND_POLL, driveOutbound(async () => ({})));
    await erasePracticeDaily();
    const app = Fastify({ logger: requestLogger(overrides?.logger ?? true) });
    mountHealth(app, 'disabled');
    mountCommandCenter(app);
    app.log.warn('No messaging channel configured. Running in deployment mode.');
    return finalize(app);
  }

  // WhatsApp, when a provider is selected. Absent — the Page configured, the
  // number not yet — nothing here stands in for it: the outbound worker refuses
  // a WhatsApp row as `channel_unavailable`, owner alerts have nowhere to go,
  // and `/webhook/whatsapp` is not mounted. The same honest absence as e-mail
  // with no mailbox, rather than a stub that answers for a channel it is not.
  const adapter: ChannelAdapter | undefined = overrides?.adapter ?? (cfg.provider === 'meta'
    ? metaAdapter({
        accessToken: cfg.META_WHATSAPP_ACCESS_TOKEN!,
        phoneNumberId: cfg.META_WHATSAPP_PHONE_NUMBER_ID!,
        appSecret: cfg.META_APP_SECRET!,
        graphVersion: cfg.META_GRAPH_API_VERSION,
      })
    : cfg.provider === '360dialog'
      ? whatsappAdapter({
          baseUrl: cfg.D360_BASE_URL!, apiKey: cfg.D360_API_KEY!, webhookSecret: cfg.WEBHOOK_SECRET!,
        })
      : undefined);

  /**
   * Tenant from the channel credential — NEVER from the payload.
   *
   * C9 — by CHANNEL as well as by account id: one Meta app carries WhatsApp,
   * Instagram and the Page, and the same number-shaped id could in principle
   * exist on two of them. The credential row says which business owns which
   * account on which channel, and nothing else is trusted.
   */
  async function resolveTenant(accountId: string, channel = 'whatsapp'): Promise<BusinessId | null> {
    const r = await sql<{ business_id: string }>`
      select business_id from resolve_tenant(${channel}, ${accountId})
    `.execute(db);
    const raw = r.rows[0]?.business_id;
    if (!raw) return null;
    const parsed = parseBusinessId(raw);
    return parsed.ok ? parsed.value : null;
  }

  /**
   * C4.a / C6 — the adapters this installation has, by channel, FOR ONE BUSINESS.
   *
   * WhatsApp is whichever provider the environment selected. E-mail leaves
   * through the mailbox the business connected (`mail_accounts`, C6): the
   * transport is bound to the job's own business, reads its live account on
   * every send, and REFUSES — says why, never pretends — when none is connected,
   * when the installation has no OAuth app for it, or when the mailbox is not on
   * her verified domain. The recording fake that stood here until C6 said `ok` to
   * mail that went nowhere; tests still pass one in as `overrides.mailTransport`.
   */
  // A3 — built here, where its parts exist; called only when a code is mailed.
  // Its parts (`credentialKey`, `oauthFetch`, `tokenCache`, `mailSenders`) are
  // made above the deployment-mode return — see PWR2 there.
  function systemMailboxTransport(): MailTransport {
    const operator = parseBusinessId(PILOT_BUSINESS_ID);
    if (!operator.ok || !systemSmtp) {
      return { provider: 'account', send: async () => ({ ok: false, retryable: false, error: 'no operator workspace' }) };
    }
    return accountMailTransport({
      db, businessId: operator.value, credentialKey, clients: oauthClients, senders: mailSenders,
      fetchImpl: oauthFetch, cache: tokenCache,
      system: { from: systemSmtp.from, onlyMailbox: systemSmtp.user },
    });
  }
  /**
   * C10 — the Page and Instagram adapters for ONE business, from the account
   * it connected itself. The token is opened for this drive and held in
   * memory only. A token Meta refuses (401) is recorded on the row, so the
   * page asks her to connect again and every later reply says why instead of
   * failing with nobody told. A row that already needs her answers with no
   * adapter — `channel_unavailable`, the honest refusal — never with the
   * environment's account, which would be someone else's Page.
   */
  const metaAdaptersFor = (businessId: BusinessId, account: MetaAccount | null): Partial<Record<string, ChannelAdapter>> => {
    if (!account) return metaMessaging;
    if (account.needsAttention) return {};
    const token = metaAccountToken(account, credentialKey);
    if (!token) return {};
    const noted = (a: ChannelAdapter): ChannelAdapter => ({
      ...a,
      ...(a.sendCommentPrivateReply ? { sendCommentPrivateReply: async (commentId: string, body: string) => {
        const r = await a.sendCommentPrivateReply!(commentId, body);
        if (!r.ok && !r.retryable && r.error.startsWith('meta 401')) {
          await withTenantTx(db, businessId, (tx) => markMetaAccountNeedsAttention(tx, account.id, 'revoked')).catch(() => undefined);
        }
        return r;
      } } : {}),
      sendText: async (to, body) => {
        const r = await a.sendText(to, body);
        if (!r.ok && !r.retryable && r.error.startsWith('meta 401')) {
          await withTenantTx(db, businessId, (tx) => markMetaAccountNeedsAttention(tx, account.id, 'revoked')).catch(() => undefined);
        }
        return r;
      },
    });
    const common = { accessToken: token, appSecret: socialSecret ?? '', graphVersion: cfg.META_GRAPH_API_VERSION, fetchImpl: metaFetch };
    return {
      messenger: noted(messengerAdapter({ accountId: account.pageId, ...common })),
      ...(account.igAccountId ? { instagram: noted(instagramAdapter({ pageId: account.pageId, igAccountId: account.igAccountId, ...common })) } : {}),
    };
  };

  /**
   * WA (0120) — a business that connected its OWN WhatsApp number sends from
   * it, with its own token. With none, the installation's number serves the
   * business that holds it, as before. A token that needs attention sends
   * nothing — `channel_unavailable`, never the installation's number, which
   * would be someone else's. A 401 marks it, once, so the page asks the owner.
   */
  const waAdaptersFor = (businessId: BusinessId, account: WhatsAppAccount | null): Partial<Record<string, ChannelAdapter | undefined>> => {
    if (!account) return {};
    if (account.needsAttention) return { whatsapp: undefined };
    const token = whatsAppAccountToken(account, credentialKey);
    if (!token) return { whatsapp: undefined };
    const base = metaAdapter({
      accessToken: token, phoneNumberId: account.phoneNumberId, appSecret: cfg.META_APP_SECRET ?? '',
      graphVersion: cfg.META_GRAPH_API_VERSION, ...(overrides?.whatsappFetch ? { fetchImpl: overrides.whatsappFetch } : {}),
    });
    const noted = async <R extends { ok: boolean; retryable?: boolean; error?: string }>(r: R): Promise<R> => {
      if (!r.ok && r.retryable === false && (r.error ?? '').startsWith('401')) {
        await withTenantTx(db, businessId, (tx) => markWhatsAppNeedsAttention(tx, account.id, 'revoked')).catch(() => undefined);
      }
      return r;
    };
    return {
      whatsapp: {
        ...base,
        sendText: async (to, body) => noted(await base.sendText(to, body)),
        ...(base.sendMedia ? { sendMedia: async (to: string, m: Parameters<NonNullable<ChannelAdapter['sendMedia']>>[1]) => noted(await base.sendMedia!(to, m)) } : {}),
        ...(base.sendTemplate ? { sendTemplate: async (to: string, tpl: Parameters<NonNullable<ChannelAdapter['sendTemplate']>>[1]) => noted(await base.sendTemplate!(to, tpl)) } : {}),
        ...(base.sendProduct ? { sendProduct: async (to: string, p: Parameters<NonNullable<ChannelAdapter['sendProduct']>>[1]) => noted(await base.sendProduct!(to, p)) } : {}),
      },
    };
  };

  /**
   * The installation's own WhatsApp number (the Meta provider's), when there is one. It sends ONLY for the business
   * whose live credential is that number (2026-10-14, the operator tool): a business with no number of its own — one
   * attached and since disconnected, one that never had one — is refused (`channel_unavailable`), never answered from
   * another workspace's number. Unknown (no Meta number configured) keeps the one provider for every business.
   */
  const installationNumber = cfg.provider === 'meta' ? (cfg.META_WHATSAPP_PHONE_NUMBER_ID ?? null) : null;

  /**
   * 0215 — the TikTok adapter for ONE business, from the account it connected itself. The grant is opened for the
   * send and renewed first when its access token has under five minutes left; a renewed grant is kept at once, whole,
   * before it is used. A grant TikTok refuses (a renewal, or a send it calls a dead token) is recorded once, so the page
   * asks the owner to connect again — and an account that needs her sends nothing: `channel_unavailable`.
   */
  const tiktokAdapterFor = (businessId: BusinessId, account: TikTokAccount | null): Partial<Record<string, ChannelAdapter | undefined>> => {
    if (!account || !tiktokApp) return { tiktok: undefined };
    if (account.needsAttention) return { tiktok: undefined };
    const dead = () => withTenantTx(db, businessId, (tx) => markTikTokNeedsAttention(tx, account.id, 'revoked'));
    return {
      tiktok: tiktokSendAdapter({
        openId: account.openId, fetchImpl: tiktokFetch, onDead: dead,
        accessToken: async () => {
          let secret: string;
          try { secret = decryptSecret(account.ciphertext, credentialKey).plain; } catch { return { token: null, retryable: false }; }
          const grant = openTikTokGrant(secret);
          if (!grant) return { token: null, retryable: false };
          if (grant.ae - Date.now() > TIKTOK_ACCESS_MARGIN_MS) return { token: grant.a };
          const renewed = await refreshTikTokGrant(tiktokApp, grant, tiktokFetch);
          if (!renewed.ok) {
            if (renewed.reason === 'rejected') await dead().catch(() => undefined);
            return { token: null, retryable: renewed.reason === 'unavailable' };
          }
          const packed = packTikTokGrant(renewed.grant);
          await withTenantTx(db, businessId, (tx) => rotateTikTokGrant(tx, account.id, encryptSecret(packed, credentialKey), credentialFingerprint(packed)));
          return { token: renewed.grant.a };
        },
      }),
    };
  };

  /**
   * Rule 201 — the TikTok Shop adapter for ONE business, from the shop it connected itself, as TikTok's above: the grant
   * opened for the send, renewed first when its access token is near its end and kept at once; a grant TikTok Shop
   * refuses is recorded once, and a shop that needs her sends nothing.
   */
  const tiktokShopAdapterFor = (businessId: BusinessId, account: TikTokShopAccount | null): Partial<Record<string, ChannelAdapter | undefined>> => {
    if (!account || !tiktokShopApp || account.needsAttention) return { tiktok_shop: undefined };
    const dead = () => withTenantTx(db, businessId, (tx) => markTikTokShopNeedsAttention(tx, account.id, 'revoked'));
    return {
      tiktok_shop: tiktokShopSendAdapter({
        app: tiktokShopApp, shopCipher: account.shopCipher, fetchImpl: tiktokShopFetch, onDead: dead,
        accessToken: async () => {
          let secret: string;
          try { secret = decryptSecret(account.ciphertext, credentialKey).plain; } catch { return { token: null, retryable: false }; }
          const grant = openTikTokShopGrant(secret);
          if (!grant) return { token: null, retryable: false };
          if (grant.ae - Date.now() > TIKTOK_SHOP_ACCESS_MARGIN_MS) return { token: grant.a };
          const renewed = await refreshTikTokShopGrant(tiktokShopApp, grant, tiktokShopFetch);
          if (!renewed.ok) {
            if (renewed.reason === 'rejected') await dead().catch(() => undefined);
            return { token: null, retryable: renewed.reason === 'unavailable' };
          }
          const packed = packTikTokShopGrant(renewed.grant);
          await withTenantTx(db, businessId, (tx) => rotateTikTokShopGrant(tx, account.id, encryptSecret(packed, credentialKey), credentialFingerprint(packed)));
          return { token: renewed.grant.a };
        },
      }),
    };
  };

  const adaptersFor = (
    businessId: BusinessId, metaAccount: MetaAccount | null = null, waAccount: WhatsAppAccount | null = null,
    waNumber: string | null = null, tiktokAccount: TikTokAccount | null = null, tiktokShopAccount: TikTokShopAccount | null = null,
  ) => {
    const email = emailAdapter({
      transport: overrides?.mailTransport ?? (smtpConfig
        ? smtpMailTransport({ db, businessId, config: smtpConfig })
        : accountMailTransport({
          db, businessId, credentialKey, clients: oauthClients, senders: mailSenders,
          fetchImpl: oauthFetch, cache: tokenCache,
        })),
    });
    const byChannel: Record<string, ChannelAdapter | undefined> = {
      // S7 — the chat page: accepted here, written to the conversation by the send path, read on the page.
      ...(adapter ? { [adapter.kind]: adapter } : {}), email, web_chat: webChatAdapter({
        // Rule 179 — the reply may follow the customer by e-mail if they left; decided by the job, minutes later.
        accepted: async (visitor) => { await boss.send(QUEUES.webChatMail, { businessId, visitor } satisfies WebChatMailJob, { startAfter: WEB_CHAT_MAIL_AFTER_S, singletonKey: `${businessId}:${visitor}` }); },
      }), ...(telegramBot ? { telegram: telegramBot.adapter } : {}),
      ...metaAdaptersFor(businessId, metaAccount),
      ...waAdaptersFor(businessId, waAccount),
      ...tiktokAdapterFor(businessId, tiktokAccount),
      ...tiktokShopAdapterFor(businessId, tiktokShopAccount),
      ...(waAccount === null && installationNumber !== null && waNumber !== installationNumber ? { whatsapp: undefined } : {}),
    };
    return (channel: string): ChannelAdapter | undefined => byChannel[channel];
  };

  /**
   * C4.a — RFC 8058 headers, minted per message from the same signing key the
   * unsubscribe page reads with, for the business the mail is sent for. Empty
   * when this installation has no public address to send anyone to, which is a
   * refusal rather than a mail without a way out (`no_unsubscribe`).
   */
  const mailHeadersFor = (businessId: BusinessId) => (
    row: { readonly to: string }, opts: { readonly locale: Locale },
  ): MailEnvelope => {
    if (!cfg.PUBLIC_BASE_URL) return { headers: {}, tag: null };
    const token = mintUnsubscribe(webSessionSecret, {
      // The BUYER's language, resolved by the store from his own client row: the
      // page behind this link is the one thing in her mail he reads that she did
      // not write, and it is no use to him in a language he does not read.
      businessId, channel: 'email', identity: row.to, locale: opts.locale,
    });
    // C4.c — the same token as the provider's event tag, so a bounce or a
    // complaint about this mail resolves to this business and this address.
    // 0133 — the same address, for the link a person can see in a marketing e-mail's footer.
    const unsubscribeUrl = `${cfg.PUBLIC_BASE_URL.replace(/\/$/, '')}/u?t=${encodeURIComponent(token)}`;
    return { headers: unsubscribeHeaders(unsubscribeUrl), tag: token, unsubscribeUrl };
  };

  await boss.work<DriveJob>(QUEUES.outbound, OUTBOUND_POLL, driveOutbound(async (tx, businessId) => {
    // Rule 204 — a showcase workspace sends through nothing: each message is recorded as sent and goes nowhere.
    const showcase = await isShowcase(tx, businessId);
    // C10 — read inside the same transaction as the send it authorises, so a
    // disconnect takes effect on the next reply, not the next boot.
    const metaAccount = await liveMetaAccount(tx, businessId);
    // WA — and the business's own WhatsApp number, read the same way.
    const waAccount = await liveWhatsAppAccount(tx, businessId);
    // …and, with none of its own, which number its credential routes: the installation's serves only its holder.
    const waNumber = waAccount ? null : await activeWhatsAppNumber(tx, businessId);
    // 0215 — and its own TikTok account, read the same way.
    const tiktokAccount = await liveTikTokAccount(tx, businessId);
    // Rule 201 — and its own TikTok Shop.
    const tiktokShopAccount = await liveTikTokShopAccount(tx, businessId);
    return {
      ...(adapter && !showcase ? { adapter } : {}),
      adapters: showcase ? showcaseAdapters(adaptersFor(businessId)('web_chat'))
        : adaptersFor(businessId, metaAccount, waAccount, waNumber, tiktokAccount, tiktokShopAccount),
      mailHeaders: mailHeadersFor(businessId),
      // F1 — a picture is sent only from Nomi's own public address.
      mediaOrigin: cfg.PUBLIC_BASE_URL ?? null,
      // 0226 — a document to an e-mail address is attached: its bytes rendered here from the invoice the address names,
      // inside the send's own call, through the same resolver the public page uses (an expired link attaches nothing).
      documentBytes: async (url) => {
        const token = invoiceLinkToken(url);
        const found = token ? await resolveInvoiceLink(db, token) : null;
        const bid = found ? parseBusinessId(found.businessId) : null;
        if (!found || !bid?.ok) return null;
        const view = await withTenantTx(db, bid.value, async (tx) => invoicePdfViewOf(tx, bid.value, found.invoiceId, dayKey(new Date(), await zoneOf(tx, bid.value))));
        const bytes = view ? invoicePdf(view) : null;
        return view && bytes ? { filename: invoicePdfFilename(view.key), contentType: 'application/pdf', bytes } : null;
      },
    };
  }));

  /**
   * Rule 179 (0283) — a reply on the website chat the customer did not see goes by e-mail from the shop's own mailbox
   * (the owner, 2026-12-14). Still being written to: looked at again once the quiet time has passed.
   */
  await boss.work<WebChatMailJob>(QUEUES.webChatMail, async ([job]: { data: WebChatMailJob }[]) => {
    if (!job) return;
    const bid = parseBusinessId(job.data.businessId);
    if (!bid.ok) return;
    // Rule 204 — a showcase's website chat follows nobody by e-mail.
    const email = (await withTenantTx(db, bid.value, (tx) => isShowcase(tx, bid.value)) ? showcaseAdapters() : adaptersFor(bid.value))('email');
    const r = await mailUnseenReplies({
      db, businessId: bid.value, visitor: job.data.visitor, now: new Date(), publicBaseUrl: cfg.PUBLIC_BASE_URL ?? null,
      send: async (m) => email?.sendMail ? email.sendMail({ ...m, headers: {}, tag: null }) : { ok: false },
    });
    if (r === 'failed') console.error('[web-chat] reply mail not sent');
    if (typeof r === 'object') {
      await boss.send(QUEUES.webChatMail, job.data, { startAfter: Math.ceil(r.laterMs / 1000) + 5 });
    }
  });

  /**
   * Rule 182 (0284) — a website-chat hand-off, mailed to the shop's helpdesk from the shop's own mailbox (queued by the
   * worker once the hand-off commits). Once per hand-off; a failed send is retried by the queue.
   */
  await boss.work<HelpdeskJob>(QUEUES.helpdesk, async ([job]: { data: HelpdeskJob }[]) => {
    if (!job) return;
    const bid = parseBusinessId(job.data.businessId);
    if (!bid.ok) return;
    // Rule 204 — and a showcase's hand-off reaches no helpdesk.
    const email = (await withTenantTx(db, bid.value, (tx) => isShowcase(tx, bid.value)) ? showcaseAdapters() : adaptersFor(bid.value))('email');
    const r = await sendHelpdeskCase({
      db, businessId: bid.value, conversationId: job.data.conversationId, sign: helpdeskSigner(credentialKey),
      send: async (m) => email?.sendMail ? email.sendMail({ ...m, headers: {}, tag: null }) : { ok: false },
    });
    if (r === 'failed') throw new Error('helpdesk mail not sent');
  });

  /**
   * 0226 — INVOICE REMINDERS, every hour: an invoice that went from Nomi and is still open three or ten days later is
   * reminded on its channel, once each — sent alone where the sweep may (English, the window open, a mailbox to send
   * from), else drafted for the owner with the reason on the card (outbound/invoiceReminders.ts). Registered beside the
   * outbound worker it feeds, for the same reason the follow-ups are.
   */


  await boss.schedule(QUEUES.invoiceReminders, '20 * * * *', {});
  await boss.work(QUEUES.invoiceReminders, async () => {
    const r = await remindDueInvoices({
      db, now: () => new Date(),
      kickDrive: async (businessId, conversationId) => { await boss.send(QUEUES.outbound, { businessId, conversationId }, { singletonKey: conversationId }); },
      // A mail can leave where the installation has SMTP (or a test's transport), else only from a connected mailbox.
      mailboxConnected: async (tx, businessId) => Boolean(overrides?.mailTransport) || smtpConfig !== null || (await liveMailAccount(tx, businessId)) !== null,
      notifyDraft: async (businessId, conversationId) => { await sendAlert(boss, { businessId, kind: 'draft_waiting', conversationId }); },
    });
    if (r.sent + r.drafted > 0) console.log(`[invoices] reminders: ${r.sent} sent, ${r.drafted} drafted for the owner`);
  });

  /**
   * C4.b — follow-ups. Once a minute, whatever is due for this installation's
   * tenant. Registered only on the messaging path, beside the outbound worker it
   * feeds: in deployment mode there is no worker to send what it would queue, and
   * a follow-up queued there would leave days late when messaging came on.
   *
   * The schedule is upserted on every boot, so a deploy never leaves two. The
   * tenant comes from this process, never from the job: a tick is a reminder to
   * look, not an instruction about whom to write to.
   */
  const sequenceDeps = {
    db, now: () => new Date(), templateState: TEMPLATE_STATE,
    // Her mail leaves through her own mailbox (C6), and a buyer's answer lands
    // there, unread by this product: no follow-up goes without a person
    // confirming he has not answered. True only for a transport whose replies
    // reach /hooks/email/inbound — none is wired in production today.
    repliesObservable: false,
    kickDrive: async (businessId: string, conversationId: string) => {
      await boss.send(QUEUES.outbound, { businessId, conversationId }, { singletonKey: conversationId });
    },
  };
  await boss.schedule(QUEUES.sequences, '* * * * *', { businessId: PILOT_BUSINESS_ID } satisfies SequenceSweepJob);
  await boss.work<SequenceSweepJob>(QUEUES.sequences, async ([job]: { data: SequenceSweepJob }[]) => {
    if (!job) return;
    /**
     * A1 — THE CLOCK LOOKS AT EVERY FACTORY. It looked at the one business the
     * environment named, so a factory that signed itself up would have had
     * follow-ups that never left and a domain check that lapsed. The schedule
     * still carries one id (it is what is already queued); the list comes from
     * `live_business_ids` — the businesses with a follow-up still running or a
     * sending domain, not every workspace that exists. The environment's
     * business is ALWAYS among them, listed or not, and is the whole list if
     * the read fails: the behaviour before this milestone, never less.
     *
     * One factory's failure must not cost the others their minute.
     */
    /**
     * A MINUTE'S WORK FITS IN A MINUTE, AND STOPS WHEN TOLD TO.
     *
     * With one business this loop could not run long. With many it can: a
     * domain check is three DNS look-ups, and a name that does not resolve
     * waits out its timeout — a few hundred of those held the process open
     * past its shutdown deadline (found on a test database full of workspaces
     * whose domains never existed). So: it leaves the moment the process is
     * closing, it stops after forty seconds so the next minute never overlaps
     * it, and it looks up at most three domains a minute. A checked domain is
     * not due again for an hour at least, so the next minute takes the next
     * three and nobody is starved. The ORDER is unchanged: her domain is looked
     * at before her sends in the same minute, so a follow-up is not held for
     * want of someone pressing "Look again".
     */
    const started = Date.now();
    const listed = await liveBusinessIds(db).catch(() => [] as readonly string[]);
    const tenants = [...new Set([PILOT_BUSINESS_ID, ...listed])]
      .map((id) => parseBusinessId(id)).flatMap((b) => (b.ok ? [b.value] : []));
    const spent = (): boolean => closing || Date.now() - started > SWEEP_BUDGET_MS;

    let lookedUp = 0;
    let inboxesRead = 0;
    for (const tenant of tenants) {
      if (spent()) return;
      // Her domain check lapses after a week by design; the clock looks again
      // before it does. Its failure must not cost the minute's sends — and
      // cannot authorise one: a lookup that fails records `missing`.
      if (lookedUp < DOMAIN_CHECKS_PER_SWEEP) {
        const r = await refreshDomainCheckIfDue({
          db, resolveDns: resolveSendingRecords, sendingInclude: process.env['SENDING_SPF_INCLUDE'] ?? null,
        }, tenant, new Date()).catch((e: unknown) => { console.warn('[domain-check]', loggableMessage(e instanceof Error ? e.message : String(e))); void errors.report(e, `worker:${QUEUES.sequences}`, { businessId: tenant }); return 'checked' as const; });
        if (r === 'checked') lookedUp++;
      }
      if (spent()) return;
      await runDueSteps(sequenceDeps, tenant)
        .catch((e: unknown) => { console.warn('[sequences]', loggableMessage(e instanceof Error ? e.message : String(e))); void errors.report(e, `worker:${QUEUES.sequences}`, { businessId: tenant }); });
    }

    /**
     * S6 (0202) — THE SURVEYS DUE, in every workspace that has one: each asked (an automated message, held by the send
     * gate like a follow-up) or set aside with its reason, in that workspace's own transaction; then sent like any reply.
     */
    const surveying = spent() ? [] : await surveyBusinessesDue(db).catch(() => [] as readonly string[]);
    for (const id of surveying) {
      if (spent()) return;
      const b = parseBusinessId(id);
      if (!b.ok) continue;
      const queued = await withTenantTx(db, b.value, (tx) => sendDueSurveys(tx, b.value, new Date(), overrides?.surveySigned))
        .catch((e: unknown) => { console.warn('[surveys]', loggableMessage(e instanceof Error ? e.message : String(e))); void errors.report(e, `worker:${QUEUES.sequences}`, { businessId: b.value }); return [] as readonly string[]; });
      for (const c of queued) await sequenceDeps.kickDrive(id, c);
    }

    /**
     * E1 — HER INBOX, LAST. Reading is network work: a mailbox whose provider
     * accepts the connection and then says nothing would delay a send that was
     * already due. So every send in this minute goes first, and reading takes
     * what is left — bounded per call and per read in the reader itself, and to
     * a few mailboxes here, so the next minute takes the next few.
     *
     * E1.2 — and WHICH mailboxes is one question, not one per business: asking
     * each tenant in turn cost a query a minute per live business to learn that
     * almost none reads mail, and the sweep ran out of budget before the
     * follow-ups that were due (the suite caught it, on a database with four
     * hundred of them).
     */
    const readable = spent() ? [] : await businessesReadingInbox(db, INBOX_READS_PER_SWEEP)
      .catch((e: unknown) => { console.warn('[inbox]', loggableMessage(e instanceof Error ? e.message : String(e))); return [] as readonly string[]; });
    for (const id of readable) {
      const b = parseBusinessId(id);
      if (!b.ok) continue;
      const tenant = b.value;
      if (spent() || inboxesRead >= INBOX_READS_PER_SWEEP) return;
      const read = await readNewMail({
        db, credentialKey, clients: oauthClients, fetchImpl: oauthFetch, cache: tokenCache,
        ownAddresses: systemSmtp ? [systemSmtp.from, systemSmtp.user] : [],
        enqueue: (job, tx) => enqueueInbound(boss, { ...job, messageType: 'text' }, txDatabase(tx)),
        seen: inboxSeen,
        // Rule 182 — a reply from the shop's helpdesk to a website-chat hand-off is shown in that chat.
        helpdesk: (m) => takeHelpdeskReply({
          db, businessId: tenant, sign: helpdeskSigner(credentialKey), now: () => new Date(),
          kickDrive: async (businessId, conversationId) => { await boss.send(QUEUES.outbound, { businessId, conversationId }, { singletonKey: conversationId }); },
        }, m),
      }, tenant).catch((e: unknown) => { console.warn('[inbox]', loggableMessage(e instanceof Error ? e.message : String(e))); void errors.report(e, `worker:${QUEUES.sequences}`, { businessId: tenant }); return null; });
      if (read && read.outcome !== 'not_reading') inboxesRead++;
      if (read && read.outcome === 'read' && read.recorded > 0) console.log(`[inbox] ${read.recorded} new mail(s) recorded`);
    }
  });

  // P3: owner alerts. QUEUES.notify → resolve owner locale/destination → send the
  // localized alert through the SAME adapter. Registered only with messaging live.
  // An alert travels by WhatsApp. Without it, the job is consumed and dropped as
  // a permanent failure — never left queued for a number connected weeks later,
  // when it would announce a conversation long since resolved.
  const noNumberForAlerts = {
    sendText: async () => ({ ok: false as const, retryable: false, error: 'no WhatsApp adapter: owner alerts need a number' }),
  };
  // One composition for every way an alert leaves (the queue's worker and the hourly retry).
  const notifyDeps = (): NotifyDeps => ({
    db, adapter: adapter ?? noNumberForAlerts, mail: alertMail, operatorMail: operatorMail,
    publicBaseUrl: cfg.PUBLIC_BASE_URL ?? null, push: pushOut, whatsappApproved: metaReviewFrom(process.env).state === 'approved',
  });
  await boss.work(QUEUES.notify, { includeMetadata: true }, async ([job]: JobWithMetadata<NotifyJob>[]) => {
    if (!job) return;
    // The owner's word after the 106 seconds (2026-10-13): an urgent alert that waited too long in the queue is
    // reported, so whatever held it back is named the day it happens (`lateUrgentAlert`).
    const late = lateUrgentAlert(job.data.kind, job.createdOn, new Date());
    if (late !== null) void errors.report(new Error(`an urgent alert (${job.data.kind}) waited ${Math.round(late / 1000)} s in the queue`),
      `worker:${QUEUES.notify}`, { businessId: job.data.businessId });
    // Phase 8 of the warmth run — WhatsApp is a way out of Nomi only once Meta
    // approved Nomi (`META_APP_REVIEW=approved:<date>`): the day it does, everyone
    // on the default notification way is on WhatsApp, with nothing rebuilt.
    // The backup alert also travels by the installation's own mail (A3), so
    // it reaches the owner with no channel connected at all.
    await deliverOwnerAlert(notifyDeps(), job.data);   // throws on retryable failure → pg-boss retries
  });
  // 0217 — every hour: what reached nobody is tried again, as it stood, for seven days (`retryUndelivered`).
  await boss.schedule(QUEUES.alertRetry, '45 * * * *', {});
  await boss.work(QUEUES.alertRetry, async () => {
    const r = await retryUndelivered(notifyDeps());
    if (r.tried > 0) console.log(`[notify] ${r.tried} undelivered alert(s) tried again; ${r.delivered} delivered`);
  });

  // CH3 — a reply the owner typed in Instagram's or Messenger's own app. Our
  // own echoes are recognised by Nomi's Meta app id, or by the id our send
  // recorded (src/pipeline/echo.ts).
  const ourMetaAppIds = [...new Set([metaLogin?.appId, process.env['META_SOCIAL_APP_ID']?.trim()]
    .filter((x): x is string => !!x))];
  await boss.work<EchoJob>(QUEUES.echo, async ([job]: { data: EchoJob }[]) => {
    if (!job) return;
    const outcome = await handleEcho(db, job.data, ourMetaAppIds);
    if (outcome === 'recorded') console.log(`[echo] the owner replied in ${job.data.channel}'s own app; the conversation is theirs`);
  });

  /**
   * Has the scheduled backup completed lately? Once a day, after the 03:00 UTC
   * job has had its turn: read the newest row it left in `backup_runs`, and if
   * it is older than 36 hours — or there is none — tell the owner. The check
   * is small on purpose; the backup itself runs elsewhere (backup/run.sh), and
   * this process only asks whether it did. A missed day is one alert a day
   * until it is fixed, never a flood.
   */
  await boss.schedule(QUEUES.backups, '30 6 * * *', { businessId: PILOT_BUSINESS_ID } satisfies BackupWatchJob);
  await boss.work<BackupWatchJob>(QUEUES.backups, async ([job]: { data: BackupWatchJob }[]) => {
    if (!job) return;
    const latest = await latestBackupRun(db);
    const fresh = backupFreshness(latest?.uploadedAt ?? null, new Date());
    if (!fresh.stale) { console.log(`[backups] last completed ${fresh.hoursSince.toFixed(1)} h ago (${latest?.name})`); return; }
    console.warn(`[backups] STALE: ${fresh.hoursSince === null ? 'no completed backup ever' : `${fresh.hoursSince.toFixed(1)} h since ${latest?.name}`}`);
    await sendAlert(boss, {
      businessId: job.data.businessId, kind: 'backup_stale', conversationId: null,
      lastBackupAt: latest?.uploadedAt.toISOString() ?? null,
    } satisfies NotifyJob, { singletonKey: 'backup_stale' });
  });

  /**
   * CC-02a — the deletion deadlines. /data-deletion promises every buyer that
   * Nomi's operator carries a deletion out within 30 days of the business
   * recording it. Once a day, after the backup check, ask across every
   * business which open requests are within 7 days of that or past it, and
   * tell whoever runs this installation — the operator alert, by e-mail
   * always (`deletionDueAlert`). A singleton per day on top of the daily
   * schedule: a redeploy or a retry never makes it two, and a request left
   * late is news again the next morning, every morning, until it is done.
   */
  await boss.schedule(QUEUES.deletions, '0 7 * * *', { businessId: PILOT_BUSINESS_ID } satisfies DeletionWatchJob);
  await boss.work<DeletionWatchJob>(QUEUES.deletions, async ([job]: { data: DeletionWatchJob }[]) => {
    if (!job) return;
    const alert = await deletionDueAlert(db, job.data.businessId, new Date());
    if (!alert) { console.log('[deletions] nothing due within 7 days'); return; }
    console.warn(`[deletions] ${alert.deletionsDue?.length ?? 0} request(s) due within 7 days or late`);
    await sendAlert(boss, alert satisfies NotifyJob,
      { singletonKey: 'deletion_due', singletonSeconds: 24 * 3600 });
  });

  /**
   * D4 (the owner's decision, 2026-10-12; 0147) — A DELETION REQUEST NOBODY
   * ANSWERS IS CHASED, NEVER CARRIED OUT. Once a day: every request waiting for
   * an owner (noted from a message, or recorded and not done) is claimed at its
   * furthest step due, once — reminded at 7 and 30 days (the owner's alert,
   * e-mail always), flagged in the app at 60 (Today and the customer's page read
   * the age). Every chase is recorded (`deletion_chases`); the business, the
   * controller, decides — Nomi deletes nothing on its own.
   */
  await boss.schedule(QUEUES.deletionChase, '15 7 * * *', {});
  await boss.work(QUEUES.deletionChase, async () => {
    const due = (await sql<{ business_id: string; step: string }>`
      select business_id::text as business_id, step from claim_deletion_chases()`.execute(db)).rows;
    for (const c of due) {
      if (c.step === '60d') continue;   // the app flags it; the chase is recorded
      // The owner's decision (2026-10-12): the reminder carries no customer data — no date, no conversation.
      await sendAlert(boss, { businessId: c.business_id, kind: 'deletion_reminder', conversationId: null } satisfies NotifyJob);
    }
    if (due.length > 0) console.log(`[deletions] ${due.length} waiting request(s) chased`);
  });

  /**
   * Phase 2a (0150) — THE MORNING SUMMARY. Every fifteen minutes: each owner whose business's clock is at or past
   * 08:00, outside their quiet hours, with the summary on, is claimed once for that local day; the notify worker
   * builds it as it leaves and sends it the owner's way (nothing on a day with nothing to say).
   */
  await boss.schedule(QUEUES.morningSummary, '*/15 * * * *', {});
  await boss.work(QUEUES.morningSummary, async () => {
    for (const due of await claimMorningSummaries(db)) {
      await sendAlert(boss, {
        businessId: due.businessId, kind: 'morning_summary', conversationId: null, personId: due.personId, summaryDay: due.day,
      } satisfies NotifyJob, { singletonKey: `morning:${due.personId}:${due.day}`, singletonSeconds: 20 * 3600 });
    }
  });

  /**
   * 0249 (jury fix C4) — THE DESK'S ALERTS. Every five minutes: replies that waited ten minutes for the owner's OK, the
   * customers whose channel's window closes within three hours, and messages that did not go — each claimed once,
   * outside the owner's quiet hours, and told as ONE alert per workspace and kind, saying how many.
   */
  await boss.schedule(QUEUES.deskAlerts, '*/5 * * * *', {});
  await boss.work(QUEUES.deskAlerts, async () => {
    for (const due of await claimDeskAlerts(db)) {
      await sendAlert(boss, {
        businessId: due.businessId, kind: due.kind, conversationId: due.conversationId, count: due.count,
      } satisfies NotifyJob);
    }
  });

  /**
   * Block 4.3 (0231) — WHAT NOMI DID FOR YOU, by e-mail, once a month: OFF unless the operator sets
   * MONTH_REPORT_MAIL=on. Every fifteen minutes each workspace whose 1st has reached 08:00 (outside the owner's quiet
   * hours) is claimed once for the month just ended, and its owner gets the month by the capped owner-mail sender.
   * Off, the schedule is taken away, so a schedule left by an earlier deploy does not queue jobs nobody works.
   */
  if (monthMailOn(process.env)) {
    await boss.schedule(QUEUES.monthReports, '*/15 * * * *', {});
    await boss.work(QUEUES.monthReports, async () => {
      const done = await monthReportsDue({ db, mail: alertMail, publicBaseUrl: cfg.PUBLIC_BASE_URL ?? null }, new Date());
      if (done.length > 0) console.log(`[month-report] ${done.length} month(s): ${done.map((d) => d.outcome).join(', ')}`);
    });
  } else {
    await boss.unschedule(QUEUES.monthReports).catch(() => undefined);
  }

  /**
   * CEIL — every hour, Meta's error rate per workspace (0085): the operator is
   * told of any workspace over the line (src/core/ops/metaErrors.ts), by e-mail
   * always, at most once in six hours — the next hour's check would repeat it.
   */
  /**
   * THE WARMTH RUN (0123) — customers' photos, fetched in the background: a
   * handful every ten minutes, each with its business's own Page token. A
   * business whose Page needs attention is not asked (`faces_due` leaves it
   * out); a look that fails is tried again later, and a kept photo stays.
   */
  await boss.schedule(QUEUES.faces, '*/10 * * * *', {});
  await boss.work(QUEUES.faces, async () => {
    const r = await fetchFaces({
      db,
      look: async (due) => {
        const bid = parseBusinessId(due.businessId);
        if (!bid.ok) return { state: 'failed' };
        // Rule 204 — a showcase's customers are invented: Meta is never asked for their photos.
        if (await withTenantTx(db, bid.value, (tx) => isShowcase(tx, bid.value))) return { state: 'failed' };
        const account = await withTenantTx(db, bid.value, (tx) => liveMetaAccount(tx, bid.value));
        const token = account && !account.needsAttention ? metaAccountToken(account, credentialKey) : null;
        if (!token) return { state: 'failed' };
        return metaProfilePhoto({ accessToken: token, graphVersion: cfg.META_GRAPH_API_VERSION, fetchImpl: metaFetch })(due.channelUserId);
      },
    });
    if (r.looked > 0) console.warn(`[faces] looked at ${r.looked}, kept ${r.kept}`);
  });

  /**
   * Block P (0244) — the same person, linked: rows never looked at, or with an order since, are linked to what an exact
   * phone or e-mail proves (the owner's decision, 2026-11-29: "auto-link with Undo"); a hint becomes a suggestion.
   * Nothing moves when rows are linked, so a run that is late or skipped costs nothing but the wait.
   */
  /**
   * Block G (0255) — the assistant in the team's own Telegram groups: each message to the bot, and the minute's sweep
   * (sessions past their three hours, reminders due). Only where this host has Nomi's Telegram bot.
   */
  if (telegramBot) {
    const groupPorts: GroupPorts = {
      db, advisorDb, advisorModel, model: teamGroupModel, api: telegramBot.groupApi,
      bot: { id: telegramBot.botId, username: telegramBot.username },
      allowanceUsed: (businessId) => allowanceUsedFor(db, businessId),
      spent: (businessId, u) => recordSpendAlone(db, businessId, u, { turn: false }),
    };
    await boss.work<{ update: GroupUpdate }>(QUEUES.teamGroups, async ([job]: { data: { update: GroupUpdate } }[]) => {
      if (!job) return;
      const u = job.data.update;
      // A date travels as text in a job.
      await handleGroupUpdate(groupPorts, u.kind === 'message' ? { ...u, at: new Date(u.at) } : u);
    });
    await boss.schedule(QUEUES.teamGroupsSweep, '* * * * *', {});
    await boss.work(QUEUES.teamGroupsSweep, async () => {
      const r = await sweepGroups(groupPorts);
      if (r.sessions > 0 || r.reminders > 0) console.warn(`[team groups] recapped ${r.sessions}, reminded ${r.reminders}`);
    });
  }

  await boss.schedule(QUEUES.samePerson, '*/5 * * * *', {});
  await boss.work(QUEUES.samePerson, async () => {
    const r = await autoLinkDue(db, 200);
    if (r.linked > 0 || r.failed > 0) console.warn(`[same person] looked at ${r.rows}, linked ${r.linked}, skipped ${r.failed}`);
  });

  await boss.schedule(QUEUES.metaErrors, '15 * * * *', { businessId: PILOT_BUSINESS_ID } satisfies MetaErrorWatchJob);
  await boss.work<MetaErrorWatchJob>(QUEUES.metaErrors, async ([job]: { data: MetaErrorWatchJob }[]) => {
    if (!job) return;
    const alert = await metaErrorAlert(db, job.data.businessId, new Date());
    if (!alert) return;
    console.warn(`[meta-errors] ${alert.metaErrors?.length ?? 0} workspace(s) over the line`);
    await sendAlert(boss, alert satisfies NotifyJob,
      { singletonKey: 'meta_errors', singletonSeconds: META_ERROR_ALERT_EVERY_HOURS * 3600 });
  });

  /**
   * 0167 — THE DEPLOY ALARM: every ten minutes, does this process have every merge main has had for an hour? A merge
   * that has not arrived is the operator's alert, once per merge; caught up, once more (src/pipeline/deployWatch.ts). Off where the process was not deployed
   * from git (local, a hand upload): it says so once. A private repository is read with `DEPLOY_WATCH_GITHUB_TOKEN`
   * (fine-grained, this repository only, Contents read), never logged; an hour without seeing main is its own alert.
   */
  const runningCommit = process.env['RAILWAY_GIT_COMMIT_SHA']?.trim() || null;
  const deployWatchToken = process.env['DEPLOY_WATCH_GITHUB_TOKEN']?.trim() || null;
  const deployRepo = process.env['RAILWAY_GIT_REPO_OWNER'] && process.env['RAILWAY_GIT_REPO_NAME']
    ? `${process.env['RAILWAY_GIT_REPO_OWNER']}/${process.env['RAILWAY_GIT_REPO_NAME']}` : null;
  if (runningCommit && deployRepo) {
    console.log(`Deploy watch: this process runs ${runningCommit.slice(0, 7)}; main is compared every ten minutes, ${deployWatchToken ? 'read with DEPLOY_WATCH_GITHUB_TOKEN' : 'read without a key (a private repository cannot be seen)'}.`);
    const unseen = unseenClock();
    await boss.schedule(QUEUES.deployWatch, '*/10 * * * *', { businessId: PILOT_BUSINESS_ID } satisfies DeployWatchJob);
    await boss.work<DeployWatchJob>(QUEUES.deployWatch, async ([job]: { data: DeployWatchJob }[]) => {
      if (!job) return;
      await deployWatchSweep({
        db, running: runningCommit, readMain: () => readMainChain(deployRepo, runningCommit, fetch, deployWatchToken), unseen,
        operatorBusinessId: job.data.businessId,
        send: async (j, key) => { await sendAlert(boss, j satisfies NotifyJob, { singletonKey: key }); },
      });
    });
  } else {
    await boss.unschedule(QUEUES.deployWatch).catch(() => undefined);
    console.log('Deploy watch: off — this process was not deployed from git (no RAILWAY_GIT_COMMIT_SHA).');
  }

  /**
   * CC-10 — no error waits for ever behind the hourly limit. At most six error
   * alerts leave in an hour; one owed while the hour is full is held and
   * counted in the next alert. When the flood has stopped there may be no
   * next one, so every five minutes the oldest held error gets the alert it
   * was owed, once the hour has room (src/db/appErrors.ts).
   */
  await erasePracticeDaily();

  // G1 — the operator's list of the last day's sign-ups, once a day.
  await boss.schedule(QUEUES.signupDigest, '15 7 * * *', {});
  await boss.work(QUEUES.signupDigest, async () => {
    const digest = await signupDigestAlert(db, PILOT_BUSINESS_ID, new Date());
    if (!digest) return;
    await sendAlert(boss, digest satisfies NotifyJob, { singletonKey: 'signup_digest', singletonSeconds: 23 * 3600 });
  });

  // G3 — every five minutes: an owner whose workspace crossed 80% or 100% of
  // today's allowance is told, once a day per line (the claim keeps the count).
  // R5 — and an owner whose assistant stepped back on its own is told, once.
  await boss.schedule(QUEUES.allowance, '*/5 * * * *', {});
  await boss.work(QUEUES.allowance, async () => {
    // KS5 — and the operator, once a day, when the installation passes its ceiling.
    const breaker = await spendBreakerAlert(db, PILOT_BUSINESS_ID);
    // BILL — a subscription for each workspace whose first channel connected with a card saved; then its e-mails, each once.
    if (stripe) await subscribeSweep(db, stripe.client, new Date()).catch((e: unknown) => console.warn(`[billing] sweep: ${loggableMessage(e instanceof Error ? e.message : String(e))}`));
    // 0246 — and each customer past a plan's count, told to Stripe's meter once.
    if (stripe) await extraCustomersSweep(db, stripe.client).catch((e: unknown) => console.warn(`[billing] further customers: ${loggableMessage(e instanceof Error ? e.message : String(e))}`));
    // KS6 — and each decision on a first connection, told to its owner once.
    // 0217 — a failed backup run, told within five minutes; and every mailbox whose grant died, told to its owner once.
    for (const job of [...await allowanceAlerts(db, new Date()), ...await demotionAlerts(db), ...(breaker ? [breaker] : []), ...await connectionDecisionAlerts(db), ...await billingAlerts(db),
      ...await backupFailureAlerts(db, PILOT_BUSINESS_ID), ...await mailboxAlerts(db),
      // Rule 192 — a workspace's own key that started failing, told to its owner once.
      ...await ownKeyAlerts(db)]) {
      await sendAlert(boss, job satisfies NotifyJob);
    }
  });

  // RET (0116) is RETIRED (0126, the owner's direction of 2026-10-04): nothing
  // is erased after 90 days, so nothing warns of it. Its daily job had a
  // schedule in pg-boss's own table; 0126 removed it, and so does every boot,
  // in case an older instance wrote it back before it stopped.
  await unscheduleRetired(boss);

  // R5 — once a day: spot checks offered on work that went out alone.
  await boss.schedule(QUEUES.spotChecks, '20 5 * * *', {});
  await boss.work(QUEUES.spotChecks, async () => {
    const n = await spotCheckSweep(db);
    if (n > 0) console.log(`[spot checks] ${n} offered on work sent alone`);
  });

  // G5b — a reply waiting past the day its channel allows is marked expired:
  // the owner sees why it was never sent, not a Send the channel refuses.
  await boss.schedule(QUEUES.draftExpiry, '*/10 * * * *', {});
  await boss.work(QUEUES.draftExpiry, async () => {
    const n = await expireWaitingDrafts(db);
    if (n > 0) console.log(`[drafts] ${n} waiting repl${n === 1 ? 'y' : 'ies'} past the channel's day marked expired`);
  });

  await boss.schedule(QUEUES.errors, '*/5 * * * *', { businessId: PILOT_BUSINESS_ID } satisfies ErrorSweepJob);
  await boss.work<ErrorSweepJob>(QUEUES.errors, async ([job]: { data: ErrorSweepJob }[]) => {
    if (!job) return;
    await errors.releaseHeld();
  });

  // The provider that carried THIS channel's event: Meta for the Page and
  // Instagram, whichever was selected for WhatsApp. It was the WhatsApp
  // adapter's for every channel, which on a 360dialog installation would have
  // recorded an Instagram message as theirs.
  const inboundAdapters: Record<string, ChannelAdapter> = Object.fromEntries(
    [...(adapter ? [adapter] : []), ...Object.values(socialIngress), ...(telegramBot ? [telegramBot.adapter] : []),
      ...(tiktokIngress ? [tiktokIngress] : []), ...(tiktokShopIngress ? [tiktokShopIngress] : [])].map((a) => [a.kind, a]),
  );
  const providerOf: Record<string, string> = Object.fromEntries(
    Object.values(inboundAdapters).map((a) => [a.kind, a.provider]),
  );

  /**
   * The buyer's name for a channel whose webhook carries none. Asked ONLY when
   * it would fill a blank — a known, named buyer costs no call — and outside
   * the tenant transaction, because it is a network call and a name is not
   * worth holding a connection for. Whatever the channel answers, the message
   * is recorded; she can name him on his page.
   */
  const nameFor = async (bid: BusinessId, channel: string, e: { waId: string; profileName: string | null }) => {
    if (e.profileName) return e.profileName;
    if (channel !== 'instagram' && channel !== 'messenger') return null;
    const known = await withTenantTx(db, bid, (tx) => knownClientName(tx, channel, e.waId));
    if (known) return known;
    // C10 — with the business's OWN Page token when it connected one; the
    // environment's account otherwise.
    const account = await withTenantTx(db, bid, (tx) => liveMetaAccount(tx, bid));
    const token = account && !account.needsAttention ? metaAccountToken(account, credentialKey) : null;
    const ask = token
      ? metaProfileLookup({ channel, accessToken: token, graphVersion: cfg.META_GRAPH_API_VERSION, fetchImpl: metaFetch })
      : inboundAdapters[channel]?.nameOf;
    return ask ? ask(e.waId) : null;
  };

  // The stored-once gate and the turn's queue, for every channel's events (the webhooks, and S7's chat page).
  /*
   * Audit batch 1 (A2) — THE EVENT'S ROW AND ITS JOB COMMIT TOGETHER. The row was committed first and the job queued
   * after, in a second step: a queue that failed between them answered the provider with an error, the provider
   * delivered again, and the row made the retry "a duplicate" — the customer's message was never read. Now one
   * transaction writes the row, the conversation, and queues the job through it (pg-boss in the same transaction);
   * a failure leaves nothing, and the retry is new.
   */
  await registerInstagramCommentWorkers({db,boss,key:credentialKey,fetchImpl:metaFetch,graphVersion:cfg.META_GRAPH_API_VERSION});

  const persistEvent = async (e: ChannelEvent, rawPayload: unknown, channel: string): Promise<'new' | 'duplicate'> => {
      const bid = await resolveTenant(e.phoneNumberId, channel);
      if (!bid) return 'duplicate';   // unknown credential: ack, never process
      // D4 (2026-10-12) — a frozen workspace (its subscription lapsed) receives nothing: the event is
      // acknowledged and dropped, never stored, and no turn runs. The channel stays connected, so renewing
      // resumes at once.
      if (await withTenantTx(db, bid, (tx) => billingHeld(tx))) return 'duplicate';
      if (e.kind === 'comment') {
        if (channel !== 'instagram') return 'duplicate';
        return withTenantTx(db,bid,async tx=>{
          const id=await insertInstagramComment(tx,bid,e);
          if(!id)return 'duplicate';
          await boss.send(QUEUES.instagramComments,{businessId:bid,commentId:id},{db:txDatabase(tx)});
          return 'new';
        });
      }
      // Seen already: answered before the name is looked up (a network call), which a duplicate never needed.
      const seen = await withTenantTx(db, bid, async (tx) => (await sql<{ id: string }>`
        select id from channel_events where id = ${e.dedupKey}`.execute(tx)).rows.length > 0);
      if (seen) return 'duplicate';
      const profileName = e.kind === 'message' ? await nameFor(bid, channel, e) : null;
      return withTenantTx(db, bid, async (tx) => {
        const r = await sql<{ id: string }>`
          insert into channel_events
            (id, business_id, channel, provider, event_type, conversation_external_id, payload, occurred_at)
          values
            (${e.dedupKey}, ${bid}, ${channel}, ${providerOf[channel] ?? 'unknown'},
             ${e.kind === 'message' ? 'message.inbound' : e.kind === 'echo' ? 'message.echo' : 'status'},
             ${e.kind === 'message' || e.kind === 'echo' ? `${channel}:${e.waId}:${e.phoneNumberId}` : null},
             ${JSON.stringify(channel==='instagram'?withoutInstagramComments(rawPayload):rawPayload)}::jsonb, ${e.occurredAt})
          on conflict (id) do nothing
          returning id
        `.execute(tx);
        if (r.rows.length === 0) return 'duplicate';
        await queueEvent(tx, bid, e, channel, profileName);
        return 'new';
      });
    };

  /** What a new event sets going, in the transaction that stored it (A2): every job goes through `tx`. */
  const queueEvent = async (tx: Tx, bid: BusinessId, e: ChannelEvent, channel: string, profileName: string | null): Promise<void> => {
      if(e.kind === 'comment')return; // comments never enter the DM/echo/status queue
      const inTx = txDatabase(tx);
      if (e.kind === 'message') {
        const conv = await ensureConversation(tx, bid, e.waId, profileName,
          channel as 'whatsapp' | 'instagram' | 'messenger');
        // Health signals live on the channel row: "when did anything arrive".
        await sql`
          update channels
             set last_inbound_at = ${e.occurredAt}, last_webhook_at = now(), updated_at = now()
           where business_id = ${bid} and kind = ${channel}
        `.execute(tx);
        // G10b — the 24-hour window is THIS buyer's. It lived on the channel
        // row, which any buyer's message moved, so one chatty buyer kept a
        // silent one's window open and Meta rejected what the gate allowed.
        // `greatest`, because webhooks can arrive out of order.
        await sql`
          update client_channels
             set last_inbound_at = greatest(coalesce(last_inbound_at, '-infinity'::timestamptz), ${e.occurredAt})
           where channel = ${channel} and channel_user_id = ${e.waId}
        `.execute(tx);
        await enqueueInbound(boss, {
          businessId: bid, conversationId: conv.conversationId,
          messageId: e.eventId, text: e.text ?? '',
          // M34 — the parser has captured these since M3; nothing carried them
          // past the webhook until now, which is why a voice note arrived as
          // empty text and was answered as though nothing had been said.
          messageType: e.messageType, mediaId: e.mediaId,
          // G2c — what it WAS, so an unreadable message reaches a person by name.
          received: e.received,
          // CH7a — and what it points at, so the owner can open it.
          ...(e.ref ? { ref: e.ref } : {}),
          // CH7 — and the shop's own post it is about, so its caption can be read.
          ...(e.postId ? { postId: e.postId } : {}),
          // 5.4 — and which of our messages it answers, so a private reply to a comment is matched for certain.
          ...(e.replyToMid ? { replyToMid: e.replyToMid } : {}),
        }, inTx);
      } else if (e.kind === 'echo') {
        // CH3 — read a little later, so a send of ours has written its id first. 0215 — TikTok's echoes too: a message
        // the owner typed in TikTok's app or on the web is the owner answering (messaging.ts names the sources).
        // Rule 201 — and TikTok Shop's: a message the shop's team typed in Seller Center.
        if (channel !== 'instagram' && channel !== 'messenger' && channel !== 'tiktok' && channel !== 'tiktok_shop') return;
        await boss.send(QUEUES.echo, {
          businessId: bid, channel, mid: e.eventId, customer: e.waId, account: e.phoneNumberId,
          text: e.text, received: e.received, appId: e.appId, occurredAt: e.occurredAt.toISOString(),
        } satisfies EchoJob, { startAfter: overrides?.echoSettleSeconds ?? ECHO_SETTLE_SECONDS, singletonKey: e.dedupKey, db: inTx });
      } else {
        const r = await channelStore(tx, bid).reconcileStatus(e.eventId, e.status, e.errorDetail);
        if (r.conversationId) {
          await boss.send(QUEUES.outbound,
            { businessId: bid, conversationId: r.conversationId },
            { singletonKey: r.conversationId, db: inTx });
        }
      }
    };

  /**
   * S7 — the chat page's message: stored once and queued exactly as a webhook's. A page switched off, or a frozen
   * workspace, takes nothing (`persistEvent` answers 'duplicate' for both, as it does a webhook's).
   */
  ingestWebChat = async (e: InboundMessageEvent): Promise<'new' | 'duplicate' | 'refused'> => {
    const page = await resolveTenant(e.phoneNumberId, 'web_chat');
    if (!page || await withTenantTx(db, page, (tx) => billingHeld(tx))) return 'refused';
    return persistEvent(e, { text: e.text }, 'web_chat');
  };

  /**
   * S7 — which business a Telegram message is for. "/start <code>" (the business's own link) ties the chat to that
   * business — a handle there, and the newest, so it is the one written to — and is not itself a message. Anything
   * else goes to the business the chat started last, while it has Telegram on; a chat that started none, to nobody.
   *
   * The start is answered by the greeting where its sentence is signed in the buyer's language (greeting.ts), with
   * the AI disclosure in front — the first message nobody approved (rule 3) — and through the send gate like any of
   * the assistant's messages. Unsigned, or with no assistant's name to disclose, nothing is said: a known gap waiting
   * on the signature, not a decision.
   */
  const routeTelegram = async (e: InboundMessageEvent): Promise<ChannelEvent | null> => {
    const text = (e.text ?? '').trim();
    const start = /^\/start(?:@\w+)?(?:\s+(\S+))?$/.exec(text);
    if (start) {
      const code = start[1] && START_CODE.test(start[1]) ? start[1] : null;
      const bid = code ? await resolveTenant(code, 'telegram') : null;
      if (bid && !(await withTenantTx(db, bid, (tx) => billingHeld(tx)))) {
        const greeted = await withTenantTx(db, bid, async (tx) => {
          const conv = await ensureConversation(tx, bid, e.waId, e.profileName, 'telegram');
          await sql`update client_channels set last_inbound_at = ${e.occurredAt} where channel = 'telegram' and channel_user_id = ${e.waId}`.execute(tx);
          const facts = (await sql<{ name: string; disclosed: boolean }>`select b.name, c.ai_disclosure_delivered_at is not null as disclosed
            from conversations c join businesses b on b.id = c.business_id where c.id = ${conv.conversationId}::uuid`.execute(tx)).rows[0];
          const hello = facts ? greetingFor(e.language, facts.name, overrides?.greetingSigned ?? GREETING_SIGNED) : null;
          // …and only in a language whose disclosure a reader signed: nothing automated reaches a buyer otherwise (0153).
          if (!hello || !facts || !autonomyReleasedFor(hello.locale)) return null;
          // Rule 149 — the opening sentence only where the operator switched it on (`disclose_first`).
          const told = facts.disclosed || !(await disclosesFirst(tx, bid));
          const disclosure = told ? null
            : disclosureFor({ detected: hello.locale, name: await assistantNameOfConversation(tx, bid, conv.conversationId), business: facts.name });
          if (!told && !disclosure) return null;
          const body = disclosure ? withDisclosure(disclosure, hello.text) : hello.text;
          return (await enqueueOutboundRow(tx, bid, conv.conversationId, body, 'employee')) !== null ? conv.conversationId : null;
        });
        if (greeted) await boss.send(QUEUES.outbound, { businessId: bid, conversationId: greeted }, { singletonKey: greeted });
      }
      return null;
    }
    const code = await telegramRoute(db, e.waId);
    return code ? { ...e, phoneNumberId: code } : null;
  };

  const app = buildIngressApp({
    ...(adapter ? { adapter } : {}),
    verifyToken: cfg.WEBHOOK_VERIFY_TOKEN,
    logger: overrides?.logger ?? true,
    // C9 — one path per channel, so a payload delivered to the wrong one is a
    // 401 rather than a message parsed into the wrong conversation.
    also: [
      ...(socialIngress.instagram ? [{ path: '/webhook/instagram', adapter: socialIngress.instagram }] : []),
      ...(socialIngress.messenger ? [{ path: '/webhook/messenger', adapter: socialIngress.messenger }] : []),
      // S7 — Telegram signs with the secret its webhook was set with, in its own header.
      // Block G (0255) — the same delivery may be a staff group's: read by the group path before the customer path (which
      // takes private chats only). Untagged and outside a notes session, it is dropped here, never stored.
      ...(telegramBot ? [{ path: '/webhook/telegram', adapter: telegramBot.adapter, signatureHeader: 'x-telegram-bot-api-secret-token',
        observe: async (payload: unknown) => {
          const u = parseGroupUpdate(payload, { id: telegramBot.botId, username: telegramBot.username });
          if (u) await observeGroupUpdate(db, u, async (g) => { await boss.send(QUEUES.teamGroups, { update: g }, { retryLimit: 0 }); });
        } }] : []),
      // 0215 — TikTok signs with the app's secret (`Tiktok-Signature`); each delivery also names the account's own
      // username, and a message from the EEA, Switzerland or the UK carries nothing but that it came: both noted on
      // the account (`tiktok_note_delivery`, definer: no tenant is known yet).
      ...(tiktokIngress ? [{
        path: '/webhook/tiktok', adapter: tiktokIngress, signatureHeader: 'tiktok-signature',
        observe: async (payload: unknown) => {
          const d = tiktokDelivery(payload);
          if (d && (d.username || d.eu)) await sql`select tiktok_note_delivery(${d.openId}, ${d.username}, ${d.eu})`.execute(db);
        },
      }] : []),
      // Rule 201 — TikTok Shop signs with the app's key and secret (`Authorization`); the seller removing the app in
      // Seller Center is noted on the shop (`tiktok_shop_note_removed`, definer: no tenant is known yet).
      ...(tiktokShopIngress ? [{
        path: '/webhook/tiktok-shop', adapter: tiktokShopIngress, signatureHeader: 'authorization',
        observe: async (payload: unknown) => {
          const d = tiktokShopDelivery(payload);
          if (d?.deauthorized && d.at !== null) await sql`select tiktok_shop_note_removed(${d.shopId}, ${d.at}::bigint)`.execute(db);
        },
      }] : []),
    ],
    route: async (e, channel) => (channel === 'telegram' && e.kind === 'message' ? routeTelegram(e) : e),

    // A2 — stored and queued in one transaction: nothing is left for an `onNewEvent` to do.
    persistEvent,
  });

  // /health's `provider` is WhatsApp's, as it always was: 'disabled' here means
  // the number is not configured, while `channels` on the process says what is.
  mountHealth(app, whatsappHere ? 'active' : 'disabled');
  mountCommandCenter(app);
  return finalize(app);
}

/** ── CLI ────────────────────────────────────────────────────────────────── */

const isMain = process.argv[1] !== undefined &&
  import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href;
if (isMain) {
  loadDotEnv();
  const generated = ensureGeneratedSecrets();
  if (generated.length) {
    console.error(`generated internal secrets (values in .env, never logged): ${generated.join(', ')}`);
  }
  // Before the database, before validateEnv: a generated CREDENTIAL_KEY means
  // the stored credentials are already orphaned, and every further step makes
  // it worse. Refuse in production; warn elsewhere.
  assertStableCredentialKey(generated, { production: process.env['NODE_ENV'] === 'production' });
  const v = validateEnv(process.env);
  if (!v.ok) {
    console.error('environment invalid:\n  ' + v.problems.join('\n  '));
    process.exit(1);
  }

  const prod = await buildProduction(v.cfg);
  // CC-10 — a crash is written down, and the operator told, before the process
  // ends with code 1 as it always did (Railway restarts it).
  installCrashReporting(process, {
    report: prod.reportError,
    exit: (code) => process.exit(code),
    log: (line, err) => console.error(line, loggableLine(err)),
  });
  await prod.app.listen({ port: v.cfg.PORT, host: '0.0.0.0' });
  { const role = processRoleFrom(process.env);
    console.log(role === 'web' ? 'Process role: web — serves pages and queues jobs; a worker process takes them (NOMI_ROLE).'
      : role === 'worker' ? 'Process role: worker — takes every queue\'s jobs and runs the cron; its pages are for the health check (NOMI_ROLE).'
      : 'Process role: all — pages and jobs in this one process (NOMI_ROLE unset).'); }
  // CC-10 — the dead-man's switch: only now that /health can answer on loopback.
  await startHeartbeat(prod.boss, { url: v.cfg.HEALTH_PING_URL ?? null, port: v.cfg.PORT, db: prod.db, model: prod.primaryModel, alarms: prod.alarms });
  if (prod.ownerAccessCodeGenerated) {
    // The owner needs this to log into the command center. Set OWNER_ACCESS_CODE
    // in the host to make it stable across deploys.
    prod.app.log.warn(`command center login code (set OWNER_ACCESS_CODE to fix): ${prod.ownerAccessCode}`);
  }
  prod.app.log.info(
    { port: v.cfg.PORT, provider: v.cfg.provider, channels: prod.channels },
    prod.channels.length === 0
      ? 'nomi up in deployment mode (health + worker infra, no messaging)'
      : 'nomi production up (webhook + worker)',
  );

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;                 // idempotent: second signal is a no-op
    shuttingDown = true;
    prod.app.log.info({ signal }, 'shutdown started');
    const force = setTimeout(() => process.exit(1), 10_000);
    force.unref();                            // bounded: never hang a deploy
    void prod.close().then(() => {
      prod.app.log.info('shutdown complete');
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
