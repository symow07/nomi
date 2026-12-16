import { registerInstagramCommentRoutes } from './instagramCommentRoutes.js';
import {
  exchangeShopifyCode, mintShopifyState, readShopifyState, readStoreName, sameShopifyNonce, shopifyAuthorizeUrl,
  shopifyQuerySigned, shopifyWebhookSigned,
} from '../../channels/shopify/install.js';
import { saveShopifyConnection, sealShopifyGrant } from '../../db/shopifyConnections.js';
import { readStoreGrant } from '../../net/shopifyOrders.js';
import { shopifyTransport } from '../../net/shopifyAdmin.js';
import { SHOPIFY_ORDERS_PAGE } from './shopifyOrders.js';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { sql } from 'kysely';
import { withTenantTx } from '../../db/client.js';
import { renderMetaPagePicker } from './metaConnect.js';
import { completeTikTokConnection, disconnectTikTokAccount } from '../../channels/tiktok/connect.js';
import { tiktokAuthorizeUrl } from '../../channels/tiktok/api.js';
import { completeTikTokShopConnection, disconnectTikTokShopAccount } from '../../channels/tiktok_shop/connect.js';
import { tiktokShopAuthorizeUrl } from '../../channels/tiktok_shop/api.js';
import { renderWhatsAppNumberPicker } from './whatsappConnect.js';
import { completeWhatsAppConnection, disconnectWhatsAppAccount, whatsAppAccountToken, type WaConnectOutcome } from '../../channels/whatsapp/connect.js';
import { submitReopenTemplate, reopenTemplateStatuses } from '../../channels/whatsapp/templates.js';
import { reopenLanguageOf, reopenParam, type ReopenLanguage } from '../../core/channel/reopen.js';
import { waDialogUrl } from '../../channels/whatsapp/embeddedSignup.js';
import { liveWhatsAppAccount } from '../../db/whatsappAccounts.js';
import { listReopenTemplates, recordSubmitted, recordStatuses } from '../../db/whatsappTemplates.js';
import {
  metaDialogUrl,
  mintMetaState,
  readMetaState,
  sameMetaNonce,
  completeMetaConnection,
  disconnectMetaAccount,
  type MetaConnectOutcome,
} from '../../channels/meta/connect.js';
import { decryptSecret, encryptSecret, credentialFingerprint } from '../../security/credentials.js';
import {
  CHANNELS_HOME,
  channelScreenHref,
  screenOfChannel,
} from './channels.js';
import { OUTREACH_CHANNELS } from '../../core/channel/registry.js';
import { outreachSettings, setOutreach } from '../../db/outreach.js';
import { DAILY_OUTREACH_CEILING } from '../../core/channel/limits.js';
import { setSendingDomain } from '../../db/sendingDomain.js';
import { randomBytes } from 'node:crypto';
import {
  OAUTH_PROVIDERS,
  authorizeUrl,
  mintOAuthState,
  pkcePair,
  readOAuthState,
  sameNonce,
  type OAuthFetch,
} from '../../connectors/oauth.js';
import { completeMailConnection, disconnectMailbox } from '../../channels/email/connectMailbox.js';
import { checkSendingDomainNow } from '../../outbound/domainCheck.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { adsDialogUrl, adsStateSecret, exchangeAdsCode, listAdAccounts } from '../../channels/meta/adSpend.js';
import { archiveAdConnection, connectAdAccount } from '../../db/adSpend.js';
import { AD_SPEND_PAGE, renderAdAccountPicker } from './adSpend.js';
import { parseCookies } from './session.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t } from './say.js';
import {
  COOKIE,
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerConnectRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    adsReady,
    connectionRefusal,
    facts,
    flashTo,
    localeOf,
    ownerOnly,
    page,
    personOf,
    sessionOf,
    takeFlash,
    tiktokReady,
    tiktokShopReady,
    waReady,
    writeCookie,
  } = kit;

    /**
   * M40.1 — the domain her mail leaves as.
   *
   * OWNER ONLY, on the same list as turning writing-first on: a wrong record
   * here damages the address she has used with buyers for years, and the damage
   * is silent. Setting it CLEARS any previous check — see `setSendingDomain`.
   */
  app.post('/app/channels/domain', async (req, reply) => {
    const sess = await ownerOnly(req, reply, 'outreach', channelScreenHref('email'));
    if (!sess) return reply;
    const b = (req.body ?? {}) as Record<string, unknown>;
    const bid = parseBusinessId(sess.businessId);
    const domain = String(b['domain'] ?? '').trim().toLowerCase();
    const selector = String(b['selector'] ?? '').trim().toLowerCase() || 'nomi';
    const shaped = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain)
      && /^[a-z0-9][a-z0-9-]*$/.test(selector);
    if (!bid.ok || !shaped) {
      return flashTo(reply, channelScreenHref('email'), bid.ok ? 'domain.flash.invalid' : 'domain.flash.failed');
    }
    await withTenantTx(deps.db, bid.value, (tx) =>
      setSendingDomain(tx, bid.value, { domain, dkimSelector: selector, by: personOf(sess).name }));
    return flashTo(reply, channelScreenHref('email'), 'domain.flash.saved');
  });

  app.post('/app/channels/domain/check', async (req, reply) => {
    const sess = await ownerOnly(req, reply, 'outreach', channelScreenHref('email'));
    if (!sess) return reply;
    const bid = parseBusinessId(sess.businessId);
    if (!bid.ok) {
      return flashTo(reply, channelScreenHref('email'), 'domain.flash.failed');
    }
    // The lookup is I/O and can fail; a failure returns empty lists, which read
    // as 'missing'. It is never allowed to read as "fine". The mechanism to
    // require is the host's, else the connected mailbox's own (C6); with neither
    // the check says it cannot confirm (`no_sender`). The same function the
    // sweep's clock uses, so her button and the clock cannot disagree.
    const check = await checkSendingDomainNow({
      db: deps.db, resolveDns: deps.resolveDns, sendingInclude: deps.sendingInclude ?? null,
    }, bid.value, new Date());
    if (!check) {
      return flashTo(reply, channelScreenHref('email'), 'domain.flash.failed');
    }
    return flashTo(reply, channelScreenHref('email'), 'domain.flash.checked');
  });

  /**
   * M42 — letting her write to someone who never wrote first.
   *
   * OWNER ONLY, alongside `messaging_activation`. On WhatsApp this decision
   * risks the number permanently, and that is not a thing a staff code should
   * be able to do on her behalf.
   */
  app.post('/app/channels/outreach', async (req, reply) => {
    const sess = await ownerOnly(req, reply, 'outreach', CHANNELS_HOME);
    if (!sess) return reply;
    const b = (req.body ?? {}) as Record<string, unknown>;
    const channel = OUTREACH_CHANNELS.find((c) => c === b['channel']);
    const bid = parseBusinessId(sess.businessId);
    if (!channel || !bid.ok) {
      return flashTo(reply, CHANNELS_HOME, 'outreach.flash.failed');
    }
    const enabled = b['enabled'] === 'true';
    const done = await withTenantTx(deps.db, bid.value, (tx) =>
      setOutreach(tx, bid.value, { channel, enabled, by: personOf(sess).name }));
    return flashTo(reply, channelScreenHref(screenOfChannel(channel)), !done ? 'outreach.flash.failed' : enabled ? 'outreach.flash.on' : 'outreach.flash.off');
  });

  /**
   * C4.a — the most first messages a day, on this channel. Owner-only for the
   * switch's own reason: the volume of mail that leaves in her name is her
   * decision about her name. Empty clears it back to the default, which the
   * form states as a number. Recorded as a new row carrying the switch as it
   * stands, so changing the number never changes whether writing first is on.
   */
  app.post('/app/channels/outreach/cap', async (req, reply) => {
    const sess = await ownerOnly(req, reply, 'outreach', CHANNELS_HOME);
    if (!sess) return reply;
    const b = (req.body ?? {}) as Record<string, unknown>;
    const channel = OUTREACH_CHANNELS.find((c) => c === b['channel']);
    const bid = parseBusinessId(sess.businessId);
    const raw = typeof b['cap'] === 'string' ? b['cap'].trim() : '';
    const cap = raw === '' ? null : /^\d{1,5}$/.test(raw) && Number(raw) >= 1 ? Number(raw) : undefined;
    const failed = () => flashTo(reply, channel ? channelScreenHref(screenOfChannel(channel)) : CHANNELS_HOME, 'outreach.flash.failed');
    if (!channel || !bid.ok || cap === undefined) return failed();
    const done = await withTenantTx(deps.db, bid.value, async (tx) => {
      const current = (await outreachSettings(tx, bid.value)).get(channel);
      return setOutreach(tx, bid.value, {
        channel, enabled: current?.enabled === true, by: personOf(sess).name, dailyCap: cap,
      });
    });
    if (!done) return failed();
    return flashTo(reply, channelScreenHref(screenOfChannel(channel)), 'outreach.flash.cap', { n: String(cap ?? DAILY_OUTREACH_CEILING) });
  });

  /**
   * M38 — who she may write to. The list, and the two decisions about it.
   *
   * NOT owner-only: an attestation carries the name of whoever made it, and the
   * person who took the card is the person who knows. Suppressing is open in
   * the safe direction — more hands able to stop a send is never the risk.
   */
  /**
   * C6 · M50 — CONNECT HER MAILBOX, with a few clicks.
   *
   * OWNER ONLY, on the `outreach` action: this is the address mail leaves as,
   * in her name, to people who never wrote to her.
   *
   * THE CALLBACK IS TIED TO THE PERSON WHO STARTED IT. The start route puts a
   * signed, ten-minute cookie on this browser holding the PKCE verifier, a nonce
   * and her person id, scoped to `/app/connect`; the provider echoes the nonce in
   * `state`. A callback with no cookie, a stale one, another provider's, another
   * person's, or a mismatched nonce connects nothing — the shape of a login-CSRF
   * that would otherwise attach an attacker's mailbox to her factory.
   */
  const OAUTH_COOKIE = 'yf_oauth';
  const redirectUriFor = (provider: string) =>
    `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/${provider}/callback`;
  const channelsFlash = (reply: FastifyReply, key: string, vars?: Record<string, string>, to: string = CHANNELS_HOME) =>
    flashTo(reply, to, key as MessageKey, vars);

  app.get('/app/connect/:provider/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'outreach', channelScreenHref('email')); if (!s) return reply;
    // 4.1 fix D3 — a mailbox is a channel customers write to (`first_channel_at` counts it): the one connection
    // question every other connect asks (the operator's stop, the first connection's approval, the card), before
    // anything is asked of the provider.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    const provider = OAUTH_PROVIDERS.find((p) => p === (req.params as { provider: string }).provider);
    const client = provider ? deps.oauthClients?.[provider] : undefined;
    if (!provider || !client || !deps.publicBaseUrl || !deps.credentialKey) {
      return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('email'));
    }
    const { verifier, challenge } = pkcePair();
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, OAUTH_COOKIE, mintOAuthState(deps.sessionSecret, { provider, verifier, nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/connect', maxAgeSec: 600 });
    // E1 — reading is asked for only when she ticked the box.
    const read = (req.query as { read?: string }).read === '1';
    return reply.redirect(authorizeUrl(provider, client, { redirectUri: redirectUriFor(provider), state: nonce, challenge, read }));
  });

  app.get('/app/connect/:provider/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'outreach', channelScreenHref('email')); if (!s) return reply;
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[OAUTH_COOKIE];
    // Used once, whatever happens next.
    writeCookie(reply, OAUTH_COOKIE, '', { path: '/app/connect', maxAgeSec: 0 });
    // 4.1 fix D3 — asked again on the way back, before the code is spent at the provider.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    const provider = OAUTH_PROVIDERS.find((p) => p === (req.params as { provider: string }).provider);
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    if (!provider || !state || state.provider !== provider || state.personId !== personOf(s).id
        || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('email'));
    }
    if (q.error || typeof q.code !== 'string' || !q.code) {
      return channelsFlash(reply, 'connect.flash.denied', undefined, channelScreenHref('email'));
    }
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('email'));
    const r = await completeMailConnection({
      db: deps.db, credentialKey: deps.credentialKey ?? null, clients: deps.oauthClients ?? {},
      fetchImpl: deps.oauthFetch ?? (fetch as unknown as OAuthFetch), now: () => new Date(),
    }, {
      businessId: bid.value, provider, code: q.code.slice(0, 2048), verifier: state.verifier,
      redirectUri: redirectUriFor(provider), by: personOf(s).name,
    });
    facts.evict(s.businessId);   // Phase 4b — a mailbox is a place buyers write: a setup step
    return r.outcome === 'connected'
      ? channelsFlash(reply, 'connect.flash.connected', { address: r.address ?? '' }, channelScreenHref('email'))
      : channelsFlash(reply, `connect.flash.${r.outcome}`, undefined, channelScreenHref('email'));
  });

  app.post('/app/connect/mail/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'outreach', channelScreenHref('email')); if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const done = bid.ok && await disconnectMailbox(deps.db, { businessId: bid.value, by: personOf(s).name });
    facts.evict(s.businessId);
    return channelsFlash(reply, done ? 'connect.flash.disconnected' : 'connect.flash.rejected', undefined, channelScreenHref('email'));
  });

  /**
   * C10 — a business connects its OWN Page and Instagram through Meta's login.
   * Owner-only under the same decision as activating messaging: it decides
   * whose conversations land in this inbox, and as whom the replies leave.
   * The state cookie ties the callback to the person who pressed Connect;
   * when she manages several Pages, the user token she granted rides in that
   * state — encrypted — for the one round trip her choice takes.
   */
  registerInstagramCommentRoutes(app,{
    db:deps.db,meta:deps.metaConnect??null,configId:deps.metaCommentsConfigId??null,baseUrl:deps.publicBaseUrl??null,
    session:sessionOf,owner:(req,reply)=>ownerOnly(req,reply,'messaging_activation','/app/channels/instagram/comments'),
    sessionToken:req=>parseCookies(req.headers.cookie)[COOKIE]??'',locale:localeOf,page,flash:takeFlash,redirect:flashTo,connectionRefusal,
    ...(deps.queueOutboundDrive?{queueDrive:deps.queueOutboundDrive}:{}),...(deps.kickDrive?{kickDrive:deps.kickDrive}:{}),
  });
  const META_COOKIE = 'yf_meta';
  const metaRedirectUri = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/meta/callback`;
  const metaReady = () => (deps.metaLogin && deps.publicBaseUrl && deps.credentialKey && deps.metaConnect) ? deps.metaConnect : null;
  const metaFlash = (reply: FastifyReply, r: MetaConnectOutcome): FastifyReply => {
    switch (r.outcome) {
      case 'connected': return channelsFlash(reply, r.instagram ? 'connect.meta.flash.connected' : 'connect.meta.flash.connectedNoIg', { page: r.page }, channelScreenHref('meta'));
      case 'no_pages': case 'page_taken': case 'subscribe_failed': case 'unavailable':
        return channelsFlash(reply, `connect.meta.flash.${r.outcome}`, undefined, channelScreenHref('meta'));
      case 'not_configured': return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('meta'));
      default: return channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('meta'));
    }
  };

  app.get('/app/connect/meta/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('meta')); if (!s) return reply;
    // G7 — the operator stopped new connections, or (KS6) the first one waits for approval: nothing is asked of Meta.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const mc = metaReady();
    if (!mc || !deps.metaLogin) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('meta'));
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, META_COOKIE,
      mintMetaState(deps.sessionSecret, { nonce, personId: personOf(s).id, tokenCiphertext: null }, Date.now()),
      { path: '/app/connect', maxAgeSec: 600 });
    return reply.redirect(metaDialogUrl(deps.metaLogin, { redirectUri: metaRedirectUri(), state: nonce, graphVersion: mc.graphVersion }));
  });

  app.get('/app/connect/meta/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('meta')); if (!s) return reply;
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[META_COOKIE];
    // Used once, whatever happens next.
    writeCookie(reply, META_COOKIE, '', { path: '/app/connect', maxAgeSec: 0 });
    // G7 — stopped while she was on Meta's page (or, KS6, not approved): nothing is connected.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const state = readMetaState(deps.sessionSecret, cookie, Date.now());
    if (!state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameMetaNonce(q.state, state.nonce)) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('meta'));
    }
    if (q.error || typeof q.code !== 'string' || !q.code) return channelsFlash(reply, 'connect.flash.denied', undefined, channelScreenHref('meta'));
    const mc = metaReady();
    const bid = parseBusinessId(s.businessId);
    if (!mc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('meta'));
    const r = await completeMetaConnection(mc, {
      businessId: bid.value, by: personOf(s).name, redirectUri: metaRedirectUri(), code: q.code.slice(0, 2048),
    });
    if (r.outcome === 'choose') {
      const carried = mintMetaState(deps.sessionSecret,
        { nonce: state.nonce, personId: personOf(s).id, tokenCiphertext: r.tokenCiphertext }, Date.now());
      // R4 (item 9) — the one callback that draws a page (the Pages to choose from): its address still holds Meta's
      // code (spent above, single-use), so it never leaves in a Referer.
      return reply.type('text/html; charset=utf-8').header('referrer-policy', 'no-referrer').send(page(req, {
        title: t(locale, 'connect.meta.choose.title'), active: 'channels',
        bodyHtml: renderMetaPagePicker(r.pages, carried, locale),
      }));
    }
    return metaFlash(reply, r);
  });

  app.post('/app/connect/meta/choose', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('meta')); if (!s) return reply;
    // G7 — the last step of connecting a Page: refused while connections are stopped, or (KS6) not yet approved.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const state = readMetaState(deps.sessionSecret, typeof b['state'] === 'string' ? b['state'] : undefined, Date.now());
    if (!state || state.personId !== personOf(s).id || !state.tokenCiphertext) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('meta'));
    }
    const mc = metaReady();
    const bid = parseBusinessId(s.businessId);
    if (!mc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('meta'));
    facts.evict(s.businessId);   // D — a Page connected is a setup step done
    const pageId = typeof b['page_id'] === 'string' ? b['page_id'].slice(0, 40) : '';
    const r = await completeMetaConnection(mc, {
      businessId: bid.value, by: personOf(s).name, redirectUri: metaRedirectUri(),
      userTokenCiphertext: state.tokenCiphertext, pageId,
    });
    return r.outcome === 'choose' ? channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('meta')) : metaFlash(reply, r);
  });

  /**
   * 0238 — AD SPEND. The owner turns it on from Results: a SECOND Meta login (its own configuration, `ads_read`
   * only — the Page connect above never asks for it), then one ad account chosen from those the token sees.
   * Owner only on the same decision as the Page connect (`messaging_activation`: connecting one of her Meta
   * accounts to Nomi), and the operator's stops (`connectionRefusal`) refuse start, callback and choose as they
   * refuse the Page's. The state is signed with a key of its own, so a Page connect's state never finishes this.
   * Without the ads login, every route here refuses and nothing is asked of Meta.
   */
  const ADS_COOKIE = 'yf_ads';
  // Rule 203: connecting and disconnecting are Settings' (the ad account page); the figures stay in Reports.
  const ADS_HOME = AD_SPEND_PAGE;
  const adsRedirectUri = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/meta-ads/callback`;
  const adsFlash = (reply: FastifyReply, key: MessageKey, params?: Record<string, string>) => flashTo(reply, ADS_HOME, key, params);

  app.get('/app/connect/meta-ads/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', ADS_HOME); if (!s) return reply;
    const ads = adsReady();
    if (!ads) return adsFlash(reply, 'adSpend.flash.notConfigured');
    const refused = await connectionRefusal(s.businessId);
    if (refused) return adsFlash(reply, refused);
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, ADS_COOKIE,
      mintMetaState(adsStateSecret(deps.sessionSecret), { nonce, personId: personOf(s).id, tokenCiphertext: null }, Date.now()),
      { path: '/app/connect', maxAgeSec: 600 });
    return reply.redirect(adsDialogUrl(ads.login, { redirectUri: adsRedirectUri(), state: nonce }));
  });

  app.get('/app/connect/meta-ads/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', ADS_HOME); if (!s) return reply;
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[ADS_COOKIE];
    writeCookie(reply, ADS_COOKIE, '', { path: '/app/connect', maxAgeSec: 0 });
    const ads = adsReady();
    if (!ads) return adsFlash(reply, 'adSpend.flash.notConfigured');
    const refused = await connectionRefusal(s.businessId);
    if (refused) return adsFlash(reply, refused);
    const state = readMetaState(adsStateSecret(deps.sessionSecret), cookie, Date.now());
    if (!state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameMetaNonce(q.state, state.nonce)) {
      return adsFlash(reply, 'adSpend.flash.expired');
    }
    if (q.error || typeof q.code !== 'string' || !q.code) return adsFlash(reply, 'adSpend.flash.denied');
    const ex = await exchangeAdsCode(ads.login, { code: q.code.slice(0, 2048), redirectUri: adsRedirectUri() }, ads.fetchImpl);
    if (!ex.ok) return adsFlash(reply, ex.reason === 'unavailable' ? 'adSpend.flash.unavailable' : 'adSpend.flash.denied');
    const listed = await listAdAccounts(ex.userToken, ads.fetchImpl);
    if (!listed.ok) return adsFlash(reply, listed.reason === 'unavailable' ? 'adSpend.flash.unavailable' : 'adSpend.flash.denied');
    if (listed.accounts.length === 0) return adsFlash(reply, 'adSpend.flash.noAccounts');
    const carried = mintMetaState(adsStateSecret(deps.sessionSecret),
      { nonce: state.nonce, personId: personOf(s).id, tokenCiphertext: encryptSecret(ex.userToken, ads.key) }, Date.now());
    // The address still holds Meta's (spent) code: it never leaves in a Referer.
    return reply.type('text/html; charset=utf-8').header('referrer-policy', 'no-referrer').send(page(req, {
      title: t(locale, 'adSpend.choose.title'), active: 'analytics',
      bodyHtml: renderAdAccountPicker(listed.accounts, carried, locale),
    }));
  });

  app.post('/app/connect/meta-ads/choose', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', ADS_HOME); if (!s) return reply;
    const ads = adsReady();
    if (!ads) return adsFlash(reply, 'adSpend.flash.notConfigured');
    const refused = await connectionRefusal(s.businessId);
    if (refused) return adsFlash(reply, refused);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const state = readMetaState(adsStateSecret(deps.sessionSecret), typeof b['state'] === 'string' ? b['state'] : undefined, Date.now());
    if (!state || state.personId !== personOf(s).id || !state.tokenCiphertext) return adsFlash(reply, 'adSpend.flash.expired');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return adsFlash(reply, 'adSpend.flash.expired');
    let token: string;
    try { token = decryptSecret(state.tokenCiphertext, ads.key).plain; } catch { return adsFlash(reply, 'adSpend.flash.expired'); }
    // Read again, so the account is one the token really sees — never what the form claims of it.
    const listed = await listAdAccounts(token, ads.fetchImpl);
    if (!listed.ok) return adsFlash(reply, listed.reason === 'unavailable' ? 'adSpend.flash.unavailable' : 'adSpend.flash.denied');
    const wanted = typeof b['account_id'] === 'string' ? b['account_id'] : '';
    const account = listed.accounts.find((a) => a.accountId === wanted);
    if (!account) return adsFlash(reply, 'adSpend.flash.noAccounts');
    await withTenantTx(deps.db, bid.value, (tx) => connectAdAccount(tx, bid.value, {
      adAccountId: account.accountId, name: account.name, currency: account.currency, timezone: account.timezone,
      ciphertext: encryptSecret(token, ads.key), fingerprint: credentialFingerprint(token), by: personOf(s).name,
    }));
    return adsFlash(reply, 'adSpend.flash.connected');
  });

  /** Archives the connection here; nothing is asked of Meta (the owner removes the app's access on Meta's side). */
  app.post('/app/connect/meta-ads/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', ADS_HOME); if (!s) return reply;
    if (!adsReady()) return adsFlash(reply, 'adSpend.flash.notConfigured');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return adsFlash(reply, 'adSpend.flash.notConfigured');
    await withTenantTx(deps.db, bid.value, (tx) => archiveAdConnection(tx, bid.value, personOf(s).name));
    return adsFlash(reply, 'adSpend.flash.disconnected');
  });

  /**
   * WA (0120) — a business connects its OWN WhatsApp number through Meta's
   * Embedded Signup. The Page connect's shape: owner-only on the same
   * decision as going live, the same stop and approval before anything is
   * asked of Meta, a signed state cookie tying the callback to the person who
   * pressed Connect, and — when the account holds several numbers — the
   * business token carried, encrypted, for the one round trip the choice takes.
   */
  const WA_COOKIE = 'yf_wa';
  const waRedirectUri = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/whatsapp/callback`;
  const waFlash = (reply: FastifyReply, r: WaConnectOutcome): FastifyReply => {
    switch (r.outcome) {
      case 'connected':
        return channelsFlash(reply, r.nameStatus && r.nameStatus !== 'APPROVED' && r.verifiedName ? 'connect.wa.flash.connectedNamePending' : 'connect.wa.flash.connected',
          { number: r.display ?? '', verified: r.verifiedName ?? '' }, channelScreenHref('whatsapp'));
      case 'no_account': case 'no_number': case 'number_taken': case 'refused': case 'unavailable':
        return channelsFlash(reply, `connect.wa.flash.${r.outcome}`, undefined, channelScreenHref('whatsapp'));
      case 'not_configured': return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
      default: return channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('whatsapp'));
    }
  };

  app.get('/app/connect/whatsapp/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const wc = waReady();
    if (!wc || !deps.waLogin) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, WA_COOKIE,
      mintMetaState(deps.sessionSecret, { nonce, personId: personOf(s).id, tokenCiphertext: null }, Date.now()),
      { path: '/app/connect', maxAgeSec: 600 });
    return reply.redirect(waDialogUrl(deps.waLogin, { redirectUri: waRedirectUri(), state: nonce, graphVersion: wc.graphVersion }));
  });

  app.get('/app/connect/whatsapp/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[WA_COOKIE];
    writeCookie(reply, WA_COOKIE, '', { path: '/app/connect', maxAgeSec: 0 });
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const state = readMetaState(deps.sessionSecret, cookie, Date.now());
    if (!state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameMetaNonce(q.state, state.nonce)) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('whatsapp'));
    }
    if (q.error || typeof q.code !== 'string' || !q.code) return channelsFlash(reply, 'connect.flash.denied', undefined, channelScreenHref('whatsapp'));
    const wc = waReady();
    const bid = parseBusinessId(s.businessId);
    if (!wc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
    const r = await completeWhatsAppConnection(wc, {
      businessId: bid.value, by: personOf(s).name, redirectUri: waRedirectUri(), code: q.code.slice(0, 2048),
    });
    if (r.outcome === 'choose') {
      const carried = mintMetaState(deps.sessionSecret,
        { nonce: state.nonce, personId: personOf(s).id, tokenCiphertext: r.tokenCiphertext }, Date.now());
      // R4 (item 9) — as Meta's Page picker: the address still holds the spent code, so it never leaves in a Referer.
      return reply.type('text/html; charset=utf-8').header('referrer-policy', 'no-referrer').send(page(req, {
        title: t(locale, 'connect.wa.choose.title'), active: 'channels',
        bodyHtml: renderWhatsAppNumberPicker(r.numbers, carried, r.wabaId, locale),
      }));
    }
    if (r.outcome === 'connected') facts.evict(s.businessId);   // D — a channel connected is a setup step done
    return waFlash(reply, r);
  });

  app.post('/app/connect/whatsapp/choose', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const state = readMetaState(deps.sessionSecret, typeof b['state'] === 'string' ? b['state'] : undefined, Date.now());
    if (!state || state.personId !== personOf(s).id || !state.tokenCiphertext) return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('whatsapp'));
    const wc = waReady();
    const bid = parseBusinessId(s.businessId);
    if (!wc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
    const wabaId = typeof b['waba_id'] === 'string' && /^[0-9]{5,30}$/.test(b['waba_id']) ? b['waba_id'] : '';
    const numberId = typeof b['number_id'] === 'string' ? b['number_id'].slice(0, 40) : '';
    if (!wabaId || !numberId) return channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('whatsapp'));
    const r = await completeWhatsAppConnection(wc, {
      businessId: bid.value, by: personOf(s).name, redirectUri: waRedirectUri(),
      tokenCiphertext: state.tokenCiphertext, wabaId, phoneNumberId: numberId,
    });
    if (r.outcome === 'connected') facts.evict(s.businessId);
    return r.outcome === 'choose' ? channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('whatsapp')) : waFlash(reply, r);
  });

  /**
   * WA-S — the reopening template: asked of Meta in the languages this
   * business serves (English always), and asked again where it stands. Owner
   * only, like the number itself: it is a message sent in the business's name.
   */
  const waTemplateContext = async (s: { businessId: string }) => {
    const wc = waReady();
    const bid = parseBusinessId(s.businessId);
    if (!wc || !bid.ok || !deps.credentialKey) return null;
    const account = await withTenantTx(deps.db, bid.value, (tx) => liveWhatsAppAccount(tx, bid.value));
    if (!account || account.needsAttention) return null;
    const token = whatsAppAccountToken(account, deps.credentialKey);
    return token ? { wc, bid: bid.value, account, token } : null;
  };
  app.post('/app/channels/whatsapp/templates/submit', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const c = await waTemplateContext(s);
    if (!c) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
    const biz = (await withTenantTx(deps.db, c.bid, (tx) => sql<{ name: string; served: string[] | null }>`
      select name, languages_served as served from businesses where id = ${c.bid}`.execute(tx))).rows[0];
    const have = new Map((await withTenantTx(deps.db, c.bid, (tx) => listReopenTemplates(tx, c.bid, c.account.wabaId))).map((r) => [r.language, r.status]));
    const wanted = [...new Set(['en', ...(biz?.served ?? [])].map((l) => reopenLanguageOf(l)).filter((l): l is ReopenLanguage => l !== null))]
      .filter((l) => have.get(l) !== 'APPROVED' && have.get(l) !== 'PENDING');
    let asked = 0; let unavailable = false;
    for (const language of wanted) {
      const r = await submitReopenTemplate({ wabaId: c.account.wabaId, token: c.token, graphVersion: c.wc.graphVersion, language, example: reopenParam(biz?.name ?? '') }, c.wc.fetchImpl);
      if (!r.ok && r.reason === 'unavailable') { unavailable = true; continue; }
      await withTenantTx(deps.db, c.bid, (tx) => recordSubmitted(tx, c.bid, {
        wabaId: c.account.wabaId, language, status: r.ok ? r.status : 'REJECTED', id: r.ok ? r.id : null,
        reason: r.ok ? null : r.detail, by: personOf(s).name,
      }));
      asked++;
    }
    return channelsFlash(reply, asked > 0 ? 'channel.wa.template.flash.submitted' : unavailable ? 'channel.wa.template.flash.unavailable' : 'channel.wa.template.flash.nothing',
      { n: String(asked) }, channelScreenHref('whatsapp'));
  });
  app.post('/app/channels/whatsapp/templates/check', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const c = await waTemplateContext(s);
    if (!c) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
    const statuses = await reopenTemplateStatuses({ wabaId: c.account.wabaId, token: c.token, graphVersion: c.wc.graphVersion }, c.wc.fetchImpl);
    if (statuses === null) return channelsFlash(reply, 'channel.wa.template.flash.unavailable', undefined, channelScreenHref('whatsapp'));
    await withTenantTx(deps.db, c.bid, (tx) => recordStatuses(tx, c.bid, c.account.wabaId, statuses));
    return channelsFlash(reply, 'channel.wa.template.flash.checked', undefined, channelScreenHref('whatsapp'));
  });

  app.post('/app/connect/whatsapp/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const wc = waReady();
    const bid = parseBusinessId(s.businessId);
    const done = wc !== null && bid.ok && await disconnectWhatsAppAccount(wc, { businessId: bid.value, by: personOf(s).name });
    facts.evict(s.businessId);
    return channelsFlash(reply, done ? 'connect.wa.flash.disconnected' : 'connect.flash.rejected', undefined, channelScreenHref('whatsapp'));
  });

  /**
   * 0215 — a business connects its OWN TikTok account (docs/guides/TIKTOK-CHANNEL.md, surface A): owner only, under the same
   * decision as activating messaging, behind the operator's stop and the first-connection approval. TikTok's own page
   * asks for the permissions; the state cookie ties the callback to the person who pressed Connect.
   */
  const TIKTOK_COOKIE = 'yf_tiktok';
  const tiktokRedirectUri = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/tiktok/callback`;
  app.get('/app/connect/tiktok/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('tiktok')); if (!s) return reply;
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused, undefined, channelScreenHref('tiktok'));
    const tc = tiktokReady();
    if (!tc || !tc.app) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('tiktok'));
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, TIKTOK_COOKIE, mintOAuthState(deps.sessionSecret, { provider: 'google', verifier: '', nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/connect/tiktok', maxAgeSec: 600 });
    return reply.redirect(tiktokAuthorizeUrl(tc.app, nonce));
  });
  app.get('/app/connect/tiktok/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('tiktok')); if (!s) return reply;
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[TIKTOK_COOKIE];
    writeCookie(reply, TIKTOK_COOKIE, '', { path: '/app/connect/tiktok', maxAgeSec: 0 });   // used once, whatever happens
    // Stopped while she was on TikTok's page (or not approved): nothing is connected.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused, undefined, channelScreenHref('tiktok'));
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    if (!state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('tiktok'));
    }
    if (q.error || typeof q.code !== 'string' || !q.code) return channelsFlash(reply, 'connect.flash.denied', undefined, channelScreenHref('tiktok'));
    const tc = tiktokReady();
    const bid = parseBusinessId(s.businessId);
    if (!tc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('tiktok'));
    const r = await completeTikTokConnection(tc, { businessId: bid.value, by: personOf(s).name, code: q.code.slice(0, 2048), redirectUri: tiktokRedirectUri() });
    facts.evict(s.businessId);   // a place customers write: a setup step
    // The address still holds TikTok's code (spent above, once): it never leaves in a Referer.
    reply.header('referrer-policy', 'no-referrer');
    return r.outcome === 'connected' ? channelsFlash(reply, 'connect.tiktok.flash.connected', undefined, channelScreenHref('tiktok'))
      : r.outcome === 'rejected' ? channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('tiktok'))
      : channelsFlash(reply, `connect.tiktok.flash.${r.outcome}`, undefined, channelScreenHref('tiktok'));
  });
  app.post('/app/connect/tiktok/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('tiktok')); if (!s) return reply;
    const tc = deps.tiktokConnect ?? null;
    const bid = parseBusinessId(s.businessId);
    const done = tc !== null && bid.ok ? await disconnectTikTokAccount(tc, { businessId: bid.value, by: personOf(s).name }) : null;
    facts.evict(s.businessId);
    return channelsFlash(reply, !done ? 'connect.flash.rejected' : done.givenBack ? 'connect.tiktok.flash.disconnected' : 'connect.tiktok.flash.disconnectedHere',
      undefined, channelScreenHref('tiktok'));
  });

  /**
   * Rule 201 — a business connects its OWN TikTok Shop (docs/guides/TIKTOK-CHANNEL.md, surface B): owner only, under the
   * same decision as activating messaging, behind the operator's stop and the first-connection approval. TikTok Shop's
   * own page asks for the permissions; the state cookie ties the callback to the person who pressed Connect. TikTok
   * Shop sends her back to the redirect address set on the app's page in Partner Center (this callback).
   */
  const TIKTOK_SHOP_COOKIE = 'yf_tiktok_shop';
  const TTS_HOME = channelScreenHref('tiktok_shop');
  app.get('/app/connect/tiktok-shop/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', TTS_HOME); if (!s) return reply;
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused, undefined, TTS_HOME);
    const tc = tiktokShopReady();
    if (!tc || !tc.app) return channelsFlash(reply, 'connect.flash.not_configured', undefined, TTS_HOME);
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, TIKTOK_SHOP_COOKIE, mintOAuthState(deps.sessionSecret, { provider: 'google', verifier: '', nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/connect/tiktok-shop', maxAgeSec: 600 });
    return reply.redirect(tiktokShopAuthorizeUrl(tc.app, nonce));
  });
  app.get('/app/connect/tiktok-shop/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', TTS_HOME); if (!s) return reply;
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[TIKTOK_SHOP_COOKIE];
    writeCookie(reply, TIKTOK_SHOP_COOKIE, '', { path: '/app/connect/tiktok-shop', maxAgeSec: 0 });   // used once, whatever happens
    // Stopped while she was on TikTok Shop's page (or not approved): nothing is connected.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused, undefined, TTS_HOME);
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    if (!state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, TTS_HOME);
    }
    if (q.error || typeof q.code !== 'string' || !q.code) return channelsFlash(reply, 'connect.flash.denied', undefined, TTS_HOME);
    const tc = tiktokShopReady();
    const bid = parseBusinessId(s.businessId);
    if (!tc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, TTS_HOME);
    const r = await completeTikTokShopConnection(tc, { businessId: bid.value, by: personOf(s).name, code: q.code.slice(0, 2048) });
    facts.evict(s.businessId);   // a place customers write: a setup step
    // The address still holds TikTok Shop's code (spent above, once): it never leaves in a Referer.
    reply.header('referrer-policy', 'no-referrer');
    return r.outcome === 'connected' ? channelsFlash(reply, 'connect.tiktok_shop.flash.connected', undefined, TTS_HOME)
      : r.outcome === 'rejected' ? channelsFlash(reply, 'connect.flash.rejected', undefined, TTS_HOME)
      : channelsFlash(reply, `connect.tiktok_shop.flash.${r.outcome}`, undefined, TTS_HOME);
  });
  app.post('/app/connect/tiktok-shop/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', TTS_HOME); if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const done = deps.tiktokShopConnect && bid.ok ? await disconnectTikTokShopAccount(deps.tiktokShopConnect, { businessId: bid.value, by: personOf(s).name }) : false;
    facts.evict(s.businessId);
    return channelsFlash(reply, done ? 'connect.tiktok_shop.flash.disconnected' : 'connect.flash.rejected', undefined, TTS_HOME);
  });

  app.post('/app/connect/meta/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('meta')); if (!s) return reply;
    const mc = metaReady();
    const bid = parseBusinessId(s.businessId);
    const done = mc !== null && bid.ok && await disconnectMetaAccount(mc, { businessId: bid.value, by: personOf(s).name });
    facts.evict(s.businessId);
    return channelsFlash(reply, done ? 'connect.meta.flash.disconnected' : 'connect.flash.rejected', undefined, channelScreenHref('meta'));
  });

  // ── Rule 194 — a Shopify store connects with one button (0286) ─────────────────────────────────────────────────
  // The owner names the store (or Shopify opens this address from the store's admin, signed), approves Nomi's app on
  // Shopify's own page, and comes back connected: the same row, switch and Disconnect as the pasted ways. Order
  // questions stay off until the owner turns them on.
  const SHOPIFY_COOKIE = 'yf_shopify';
  const shopifyRedirectUri = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/shopify/callback`;
  const shopifyTo = (reply: FastifyReply, key: string, vars?: Record<string, string>) => flashTo(reply, SHOPIFY_ORDERS_PAGE, key as MessageKey, vars);
  app.get('/app/connect/shopify/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', SHOPIFY_ORDERS_PAGE); if (!s) return reply;
    // G7 — the operator stopped new connections, or (KS6) the first one waits for approval: nothing is asked of Shopify.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return shopifyTo(reply, refused);
    const app_ = deps.shopifyApp ?? null;
    if (!app_ || !deps.publicBaseUrl || !deps.credentialKey) return shopifyTo(reply, 'connect.flash.not_configured');
    const q = req.query as Record<string, unknown>;
    // From the store's admin Shopify signs the address it opens; a typed name carries no signature and needs none.
    if (typeof q['hmac'] === 'string' && !shopifyQuerySigned(q, app_.clientSecret)) return shopifyTo(reply, 'connect.flash.rejected');
    const shop = readStoreName(typeof q['shop'] === 'string' ? q['shop'].slice(0, 300) : '');
    if (!shop) return shopifyTo(reply, 'shopifyOrders.install.refused.name');
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, SHOPIFY_COOKIE, mintShopifyState(deps.sessionSecret, { nonce, personId: personOf(s).id, shop }, Date.now()),
      { path: '/app/connect', maxAgeSec: 600 });
    return reply.redirect(shopifyAuthorizeUrl(app_, { shop, redirectUri: shopifyRedirectUri(), state: nonce }));
  });

  app.get('/app/connect/shopify/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', SHOPIFY_ORDERS_PAGE); if (!s) return reply;
    const cookie = parseCookies(req.headers.cookie)[SHOPIFY_COOKIE];
    writeCookie(reply, SHOPIFY_COOKIE, '', { path: '/app/connect', maxAgeSec: 0 });
    const refused = await connectionRefusal(s.businessId);
    if (refused) return shopifyTo(reply, refused);
    const app_ = deps.shopifyApp ?? null;
    const bid = parseBusinessId(s.businessId);
    if (!app_ || !deps.credentialKey || !bid.ok) return shopifyTo(reply, 'connect.flash.not_configured');
    const q = req.query as Record<string, unknown>;
    const state = readShopifyState(deps.sessionSecret, cookie, Date.now());
    if (!state || state.personId !== personOf(s).id || typeof q['state'] !== 'string' || !sameShopifyNonce(q['state'], state.nonce)) {
      return shopifyTo(reply, 'connect.flash.expired');
    }
    if (typeof q['code'] !== 'string' || q['code'] === '') return shopifyTo(reply, 'connect.flash.denied');
    // Shopify signed the whole answer, and it is for the store this browser asked about.
    if (!shopifyQuerySigned(q, app_.clientSecret) || readStoreName(typeof q['shop'] === 'string' ? q['shop'] : '') !== state.shop) {
      return shopifyTo(reply, 'connect.flash.rejected');
    }
    const transport = deps.shopifyTransport ?? shopifyTransport;
    const got = await exchangeShopifyCode(app_, state.shop, q['code'].slice(0, 512), transport, Date.now());
    if (!got.ok) return shopifyTo(reply, got.refusal === 'refused' ? 'connect.flash.rejected' : 'shopifyOrders.refused.unavailable');
    // The same check the pasted ways pass: Shopify answers with this token, and it may read orders.
    const grant = await readStoreGrant(state.shop, { way: 'token', token: got.grant.token }, transport);
    if (!grant.ok) return shopifyTo(reply, grant.refusal === 'scope_missing_read_orders' ? 'shopifyOrders.refused.scope_missing_read_orders' : 'shopifyOrders.refused.unavailable');
    const ciphertext = sealShopifyGrant({ ...got.grant, scopes: grant.scopes }, deps.credentialKey);
    await withTenantTx(deps.db, bid.value, (tx) => saveShopifyConnection(tx, bid.value, {
      shop: state.shop, way: 'oauth', ciphertext, scopes: grant.scopes, version: grant.version, by: personOf(s).id,
    }));
    // The address still holds Shopify's spent code: it never leaves in a Referer.
    reply.header('referrer-policy', 'no-referrer');
    return shopifyTo(reply, 'shopifyOrders.flash.connected');
  });

  // Shopify's webhooks for the app: uninstalled, and the three privacy requests every Shopify app must answer. Each is
  // signed with the app's secret over the raw body; an unsigned one is refused before anything is read.
  // Registered always (the public-route list names it); with no Shopify app of this installation, nothing is here.
  {
    const secret = deps.shopifyApp?.clientSecret ?? null;
    app.register(async (scope) => {
      scope.removeContentTypeParser('application/json');
      scope.addContentTypeParser('application/json', { parseAs: 'string', bodyLimit: 256 * 1024 }, (_req, b, done) => done(null, b));
      scope.post('/hooks/shopify', async (req, reply) => {
        if (secret === null) return reply.code(404).send({ error: 'not_found' });
        const raw = typeof req.body === 'string' ? req.body : '';
        if (!shopifyWebhookSigned(raw, req.headers['x-shopify-hmac-sha256'], secret)) return reply.code(401).send({ error: 'signature' });
        const topic = String(req.headers['x-shopify-topic'] ?? '');
        const shop = String(req.headers['x-shopify-shop-domain'] ?? '').toLowerCase();
        // Nomi keeps no Shopify customer record (a lookup keeps an order's name, and goes with the customer when
        // they are erased in Nomi), so a customer's data request or erasure has nothing here to send or remove.
        if (topic === 'shop/redact') {
          await sql`select shopify_erase_shop(${shop})`.execute(deps.db);
        } else if (topic === 'app/uninstalled') {
          await sql`select shopify_forget_shop(${shop})`.execute(deps.db);
        }
        return reply.send({ received: true });
      });
    });
  }
}
