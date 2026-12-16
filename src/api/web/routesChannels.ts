import { liveMailAccount } from '../../db/mailAccounts.js';
import { liveShopifyConnection } from '../../db/shopifyConnections.js';
import { shopifyEmbedLink } from '../../core/channel/shopifyEmbed.js';
import { boardToolFacts } from '../../db/boardTools.js';
import type { BoardState, BoardTools } from './switchboard.js';
import { settingsHref } from './settingsNavigation.js';
import { approvalState, askApproval } from '../../db/connectionApproval.js';
import { whereSeenFrom } from '../../core/owner/whereSeen.js';
import { renderApprovalCard } from './connectionApproval.js';
import { notifyOperatorOfConnectionAsk, notifyOperatorOfWhatsAppNumber } from '../../pipeline/notify.js';
import { normalizePhone } from '../../core/channel/phone.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { sql } from 'kysely';
import { withTenantTx } from '../../db/client.js';
import { connectMetaChannel } from './metaChannels.js';
import { liveTikTokAccount } from '../../db/tiktokAccounts.js';
import { liveTikTokShopAccount } from '../../db/tiktokShopAccounts.js';
import { liveWhatsAppAccount } from '../../db/whatsappAccounts.js';
import { listReopenTemplates } from '../../db/whatsappTemplates.js';
import {
  metaAccountToken,
} from '../../channels/meta/connect.js';
import {
  channelsMark,
  channelsWatch,
} from './live.js';
import { renderYourAccounts, type YourAccounts } from './yourAccounts.js';
import { checkMetaAccount } from '../../channels/meta/health.js';
import { liveMetaAccount, markMetaAccountNeedsAttention, newestInboundOnMeta } from '../../db/metaAccounts.js';
import {
  loadChannels,
  renderChannelScreen,
  renderConnectGuide,
  channelFlash,
  CHANNEL_SCREENS,
  CHANNELS_HOME,
  channelScreenHref,
  channelScreenTitle,
  EMAIL_SAVE,
  type ChannelScreen,
  type EmailKept,
  disconnectChannel,
  reconnectChannel,
  testChannel,
  saveOwnerPhone,
  connectConfiguredNumber,
} from './channels.js';
import {
  PROMISES_SAVE,
  ORDERS_PAGE,
  loadOrderStaleDays,
  saveOrderStaleDays,
  renderOrdersPage,
  submitPromises,
} from './howYouSell.js';
import { outreachSettings, setOutreach } from '../../db/outreach.js';
import { setSendingDomain, sendingDomain } from '../../db/sendingDomain.js';
import { loadAccounts, renderAccounts } from './connect.js';
import {
  keyStatus,
} from '../../prospects/service.js';
import { loadFactory, renderBusinessScreen, BUSINESS_SCREEN_PATH, type BusinessScreen } from './factory.js';
import { activate, deactivate, setPilotMode } from '../../channels/activation.js';
import { stopAssistant, startAssistant } from '../../db/assistantStop.js';
import { addToAllowlist, archiveFromAllowlist } from '../../channels/allowlist.js';
import {
  renderTechnicalSection,
} from './pilot.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import {
  ASSISTANT_HOME,
} from './layout.js';
import { liveRegion, type Flash } from './flash.js';
import { businessName, chatPageKey, setChatPage } from '../../db/webChat.js';
import { chatLogo, loadLook, saveCheck, saveLook } from '../../db/webChatLook.js';
import { readLookForm, readSitePage } from '../../core/channel/webChatLook.js';
import { WEBSITE_CHECK, WEBSITE_CLASH, WEBSITE_SAVE, WEBSITE_WORDPRESS, type WebsiteKept } from './websiteChat.js';
import { wordpressPluginFiles, storedZip, WP_PLUGIN_SLUG } from '../../core/channel/wordpressPlugin.js';
import { crc32 } from 'node:zlib';
import { settleClash, siteClashes, siteLookedAt, sitePages } from '../../db/siteReading.js';
import { publicFetcher } from '../../net/publicFetch.js';
import { setTelegram, telegramCode } from '../../db/telegram.js';
import { GREETING_LOCALES, greetingText, type GreetingLocale } from '../../core/conversation/greeting.js';
import { type OwnerSession } from './session.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, booksShown } from './say.js';
import {
  type WebDeps,
  type WebKit,
} from './app.js';

/** Rule 182 — the plugin's version: raised when its file changes. */
const WP_PLUGIN_VERSION = '1.0.0';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerChannelsRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    authed,
    businessOffer,
    connectionRefusal,
    facts,
    flashTo,
    goLiveExtras,
    hostChannels,
    inboundLinks,
    localeOf,
    ownerOnly,
    page,
    personOf,
    promisesBody,
    prospectDeps,
    qboReady,
    sessionOf,
    sheetsReady,
    takeFlash,
    technicalFor,
    technicalParts,
    tiktokReady,
    tiktokShopReady,
    waReady,
    whatsappConfigured,
    xeroReady,
  } = kit;

    const guide = (s: OwnerSession, locale: Locale, more: { kept?: string; invalid?: boolean; flash?: Flash | null } = {}) =>
    renderConnectGuide(locale, {
      viewer: personOf(s), canAsk: !!deps.systemMail, contact: deps.legalContact ?? null, ...more,
    });
  // Phase 9 — the tab says the page's own name, like its heading.
  app.get('/app/settings/channels/whatsapp/connect', authed('channels', (s, req, locale, reply) => ({
    title: t(locale, 'channel.connect.title'), bodyHtml: guide(s, locale, { flash: takeFlash(req, reply) }) })));
  // Phase 9 — the guide's first step: the number goes to Nomi's team.
  app.post('/app/channels/whatsapp/ask', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', '/app/channels/whatsapp/connect');
    if (!s) return reply;
    const raw = String((req.body as { number?: unknown } | undefined)?.number ?? '').slice(0, 32);
    const number = normalizePhone(raw);
    if (!number) {
      return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
        title: t(localeOf(req), 'channel.connect.title'), active: 'channels', bodyHtml: guide(s, localeOf(req), { kept: raw, invalid: true }) }));
    }
    const r = deps.systemMail
      ? await notifyOperatorOfWhatsAppNumber({ db: deps.db, mail: deps.systemMail }, deps.businessId, s.businessId, number)
        .catch(() => 'failed' as const)
      : 'skipped' as const;
    return flashTo(reply, '/app/channels/whatsapp/connect',
      r === 'sent' ? 'channel.connect.flash.sent' : 'channel.connect.flash.failed');
  });

  const channelAction = (path: string, run: (businessId: string, actor: string) => Promise<import('./channels.js').ChannelActionResult>) =>
    app.post(path, async (req, reply) => {
      // Phase 4 — the number's lifecycle is the owner's, like connecting it:
      // a disconnect stops buyers' messages, a test writes to a real phone.
      const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp'));
      if (!s) return reply;
      const r = await run(s.businessId, personOf(s).id);
      return flashTo(reply, channelScreenHref('whatsapp'), channelFlash(r.code));
    });
  for (const kind of ['instagram', 'messenger'] as const) {
    app.post(`/app/channels/${kind}/connect`, async (req, reply) => {
      const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('meta'));
      if (!s) return reply;
      // G7 / KS6 — the same one question as the other connect routes (found 2026-10-01: this one never asked).
      const refused = await connectionRefusal(s.businessId);
      if (refused) return flashTo(reply, CHANNELS_HOME, refused);
      const configured = hostChannels(s.businessId)[kind];
      const r = await connectMetaChannel(deps.db, s.businessId, kind, configured ?? null, personOf(s).id);
      facts.evict(s.businessId);   // Phase 4b — any connected channel completes the setup step
      const key = r.code === 'connected' ? 'reach.inbound.flash.connected'
        : r.code === 'already_connected' ? 'reach.inbound.flash.already'
        : r.code === 'account_taken' ? 'reach.inbound.flash.taken'
        : r.code === 'not_configured' ? 'reach.inbound.flash.notConfigured'
        : 'channel.flash.failed';
      return flashTo(reply, channelScreenHref('meta'), key as MessageKey);
    });
  }

  app.post('/app/channels/whatsapp/connect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp'));
    if (!s) return reply;
    // G7 — the operator stopped new connections; KS6 — or the first one waits for approval.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    const r = await connectConfiguredNumber(deps.db, s.businessId, personOf(s).id, hostChannels(s.businessId).number);
    facts.evict(s.businessId);   // D — a channel connected is a setup step done
    return flashTo(reply, channelScreenHref('whatsapp'), channelFlash(r.code));
  });
  channelAction('/app/channels/whatsapp/disconnect', (b, actor) => disconnectChannel(deps.db, b, actor));
  // 4.1 fix D3 — reconnecting writes the channel's `connected_at` again, so it asks the one connection question too.
  app.post('/app/channels/whatsapp/reconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp'));
    if (!s) return reply;
    const refused = await connectionRefusal(s.businessId);
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    const r = await reconnectChannel(deps.db, s.businessId, personOf(s).id);
    return flashTo(reply, channelScreenHref('whatsapp'), channelFlash(r.code));
  });
  channelAction('/app/channels/whatsapp/test', (b, actor) => testChannel(deps.db, b, actor, whatsappConfigured));

  /**
   * KS6 (0115) — the owner asks the operator to look at the business before
   * its first channel connects, naming where it can be seen. Once: a second
   * ask changes nothing. The operator hears at once, by the installation's own
   * mail; the decision comes back to the owner by e-mail (the five-minute sweep).
   */
  app.post('/app/channels/approval', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', CHANNELS_HOME);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return flashTo(reply, CHANNELS_HOME, 'approval.flash.failed');
    const raw = (req.body as { page?: unknown } | undefined)?.page;
    const page = whereSeenFrom(typeof raw === 'string' ? raw : '');
    if (!page) return flashTo(reply, `${CHANNELS_HOME}#approval`, 'approval.flash.bad_page');
    const r = await withTenantTx(deps.db, bid.value, async (tx) =>
      (await approvalState(tx, bid.value)).needed ? askApproval(tx, page, personOf(s).name) : 'not_needed' as const)
      .catch(() => null);
    if (r === null) return flashTo(reply, CHANNELS_HOME, 'approval.flash.failed');
    if (r === 'asked' && deps.systemMail) {
      void notifyOperatorOfConnectionAsk({ db: deps.db, mail: deps.systemMail }, deps.businessId, s.businessId).catch(() => undefined);
    }
    return flashTo(reply, `${CHANNELS_HOME}#approval`, r === 'asked' ? 'approval.flash.asked' : r === 'not_needed' ? 'approval.flash.not_needed' : 'approval.flash.already');
  });

  // P3 follow-up: owner alert destination (minimal action, validated + audited).
  app.post('/app/settings/owner-phone', async (req, reply) => {
    // Phase 4 — where the owner's own alerts go is the owner's to change.
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('alerts'));
    if (!s) return reply;
    const phone = String((req.body as { phone?: string } | undefined)?.phone ?? '');
    const r = await saveOwnerPhone(deps.db, s.businessId, phone, personOf(s).id);
    return flashTo(reply, channelScreenHref('alerts'), `settings.flash.${r.code}` as MessageKey);
  });

  /**
   * CH1 — "Your accounts": each step of connecting a Page, read now — Meta's
   * word on the token, the permissions and the subscription
   * (channels/meta/health.ts), our own record of the newest message on each
   * channel. Null where this installation offers no Page to connect. A token
   * Meta says is no longer good is recorded as a send would have found it, so
   * every other page and every send agrees with this one.
   */
  const yourAccountsFor = async (businessId: string): Promise<YourAccounts | null> => {
    const mc = deps.metaConnect;
    if (!mc || !mc.login || !mc.credentialKey) return null;
    const bid = parseBusinessId(businessId);
    if (!bid.ok) return null;
    const { account, newest } = await withTenantTx(deps.db, bid.value, async (tx) => ({
      account: await liveMetaAccount(tx, bid.value), newest: await newestInboundOnMeta(tx, bid.value),
    }));
    const token = account ? metaAccountToken(account, mc.credentialKey) : null;
    const check = account && token
      ? await checkMetaAccount({ pageId: account.pageId, token, login: mc.login, graphVersion: mc.graphVersion, fetchImpl: mc.fetchImpl })
      : null;
    if (account && check?.token === 'invalid' && !account.needsAttention) {
      await withTenantTx(deps.db, bid.value, (tx) => markMetaAccountNeedsAttention(tx, account.id, 'revoked'));
    }
    return {
      page: account?.pageName ?? null,
      instagram: account?.igAccountId ? (account.igUsername ? `@${account.igUsername}` : account.igAccountId) : null,
      check, needsAttention: account?.needsAttention != null || check?.token === 'invalid',
      firstMessage: newest,
    };
  };

  /*
   * Phase 9 (w4-business-assistant-05, -07; w4-whole-15) — the channels are a
   * screen each, under their one home, My business › Where customers reach
   * you. `/app/channels` answers with that home: an old link, a bookmark and
   * the approval e-mail (CONNECTION_APPROVAL_PAGE) all still land.
   */
  app.get('/app/channels', async (req, reply) => {
    if (!sessionOf(req)) return reply.redirect('/login');
    return reply.redirect(CHANNELS_HOME);
  });
  // S7 — the chat page on or off: the owner's, since it lets the assistant answer there (going live, rule 11).
  app.post('/app/channels/chat', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('chat')); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !deps.chatIngest) return reply.redirect(channelScreenHref('chat'));
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    // 4.1 fix D3 — switching the page on connects a channel: the one connection question first. Off is never refused.
    const refused = on ? await connectionRefusal(s.businessId) : null;
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    await withTenantTx(deps.db, bid.value, (tx) => setChatPage(tx, bid.value, on, personOf(s).id));
    facts.evict(s.businessId);
    return flashTo(reply, channelScreenHref('chat'), on ? 'channels.chat.flash.on' : 'channels.chat.flash.off');
  });
  // Rule 173 — the chat's look on the business's own site and the site's address: the page's ONE Save (rule 104). A
  // refusal sends the page back with what was typed and the reason under its field; nothing is saved.
  app.post(WEBSITE_SAVE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('chat')); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect(channelScreenHref('chat'));
    const body = (req.body ?? {}) as Record<string, unknown>;
    const read = readLookForm(body);
    if (!read.ok) {
      const values = Object.fromEntries(['toneChoice', 'tone', 'greeting', 'q0', 'q1', 'q2', 'corner', 'hello', 'site', 'helpdesk']
        .map((k) => [k, typeof body[k] === 'string' ? body[k] as string : '']));
      return channelScreenPage(req, reply, s, 'chat', undefined, { values, why: read.why });
    }
    await withTenantTx(deps.db, bid.value, (tx) => saveLook(tx, bid.value, read.look));
    return flashTo(reply, `${channelScreenHref('chat')}#look`, 'ws.flash.saved');
  });
  // Rule 173 — "Check my site": the site's home page read once (the public fetcher: no private address, no redirect
  // to one), for what it is built with and whether the chat's line is on it. Nothing on the site is run.
  app.post(WEBSITE_CHECK, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('chat')); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect(channelScreenHref('chat'));
    const { key, look } = await withTenantTx(deps.db, bid.value, async (tx) => ({ key: await chatPageKey(tx, bid.value), look: await loadLook(tx, bid.value) }));
    const back = `${channelScreenHref('chat')}#install`;
    if (!key || !look.siteUrl) return reply.redirect(back);
    const page = await (deps.storeFetcher ?? publicFetcher).get(`${look.siteUrl}/`).catch(() => null);
    if (!page || page.status >= 400) return flashTo(reply, back, 'ws.flash.unreachable');
    const seen = readSitePage(page.body, key);
    await withTenantTx(deps.db, bid.value, (tx) => saveCheck(tx, bid.value, seen.platform, seen.found));
    return flashTo(reply, back, seen.found ? 'ws.flash.found' : 'ws.flash.missing');
  });
  // Rule 182 — the WordPress plugin, made for this workspace: activating it puts the chat's line on every page. A GET:
  // nothing changes, and the file holds only the chat's public address (the line the page already shows).
  app.get(WEBSITE_WORDPRESS, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('chat')); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect(channelScreenHref('chat'));
    const key = await withTenantTx(deps.db, bid.value, (tx) => chatPageKey(tx, bid.value));
    const files = key ? wordpressPluginFiles(`${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/chat/${key}`, WP_PLUGIN_VERSION) : null;
    if (!files) return reply.redirect(`${channelScreenHref('chat')}#install`);
    const zip = storedZip(files.map((f) => ({ name: f.name, bytes: new TextEncoder().encode(f.text) })), (b) => crc32(b), (x) => new TextEncoder().encode(x));
    reply.header('cache-control', 'private, no-store');
    reply.header('content-disposition', `attachment; filename="${WP_PLUGIN_SLUG}.zip"`);
    return reply.type('application/zip').send(Buffer.from(zip));
  });
  // Rule 175 — between a line read from the site and one she taught that disagree, the owner keeps one; the other is
  // archived (never deleted). Only a pair that still disagrees is touched.
  app.post(WEBSITE_CLASH, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('chat')); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect(channelScreenHref('chat'));
    const b = (req.body ?? {}) as Record<string, unknown>;
    const id = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v) ? v : null;
    const siteId = id(b['site']); const taughtId = id(b['taught']);
    const keep = b['keep'] === 'site' ? 'site' : b['keep'] === 'taught' ? 'taught' : null;
    const back = `${channelScreenHref('chat')}#site`;
    if (!siteId || !taughtId || !keep) return flashTo(reply, back, 'site.flash.gone');
    const done = await withTenantTx(deps.db, bid.value, (tx) => settleClash(tx, bid.value, siteId, taughtId, keep, personOf(s).name));
    return flashTo(reply, back, done ? 'site.flash.kept' : 'site.flash.gone');
  });
  // S7 — Telegram on or off for this business: the owner's, the same way.
  app.post('/app/channels/telegram', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('telegram')); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !deps.telegramBot) return reply.redirect(channelScreenHref('telegram'));
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    // 4.1 fix D3 — Telegram on connects a channel: the one connection question first. Off is never refused.
    const refused = on ? await connectionRefusal(s.businessId) : null;
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    await withTenantTx(deps.db, bid.value, (tx) => setTelegram(tx, bid.value, on, personOf(s).id));
    facts.evict(s.businessId);
    return flashTo(reply, channelScreenHref('telegram'), on ? 'channels.telegram.flash.on' : 'channels.telegram.flash.off');
  });
  /** One channel's page (rule 104: the same page a refused Save is sent back as, with what was typed kept). */
  const channelScreenPage = async (req: FastifyRequest, reply: FastifyReply, s: OwnerSession, screen: ChannelScreen, emailKept?: EmailKept, websiteKept?: WebsiteKept) => {
      const locale = localeOf(req);
      const flash = takeFlash(req, reply);
      const bid = parseBusinessId(s.businessId);
      const loaded = await loadChannels(deps.db, s.businessId, whatsappConfigured, deps.templateState ?? 'none',
        hostChannels(s.businessId).number);
      // WA — her own WhatsApp number, and whether Embedded Signup is offered at all.
      const waOwn = screen === 'whatsapp' && bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => liveWhatsAppAccount(tx, bid.value)).catch(() => null) : null;
      const waTemplates = bid.ok && waOwn ? await withTenantTx(deps.db, bid.value, (tx) => listReopenTemplates(tx, bid.value, waOwn.wabaId)).catch(() => []) : [];
      const data = {
        ...loaded, waSelfServe: waReady() !== null, waTemplates,
        waOwn: waOwn ? { display: waOwn.display, verifiedName: waOwn.verifiedName, nameStatus: waOwn.nameStatus, needsAttention: waOwn.needsAttention !== null } : null,
      };
      // C9 — which inbound channels this host can offer, and which she connected.
      const inbound = await inboundLinks(s.businessId);
      // C6 — the mail accounts, on E-mail's screen.
      const accounts = screen === 'email' && bid.ok ? await loadAccounts(deps.db, bid.value, {
        clients: deps.oauthClients ?? {}, publicBaseUrl: deps.publicBaseUrl ?? null,
        smtpFrom: deps.smtpFrom ?? null, apollo: await keyStatus(prospectDeps(), bid.value),
      }) : null;
      // CH1 — each step of connecting a Page, on Instagram and Messenger's screen.
      const yours = screen === 'meta' ? await yourAccountsFor(s.businessId) : null;
      // S7 — the chat page's address while it is on.
      const chatKey = screen === 'chat' && bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => chatPageKey(tx, bid.value)) : null;
      // Rule 173 — how the chat looks on the business's own site, with the shop's name and logo for the preview.
      // Rule 175 — and what the chat knows from that site: its pages read, the weekly look, where it disagrees.
      const site = screen === 'chat' && bid.ok && chatKey ? await withTenantTx(deps.db, bid.value, async (tx) => {
        const look = await loadLook(tx, bid.value);
        return {
          look, logo: await chatLogo(tx, bid.value), business: await businessName(tx, bid.value),
          knows: deps.pageFactsReader ? {
            pages: await sitePages(tx, bid.value, look.siteUrl ? look.siteHosts : []),
            lookedAt: await siteLookedAt(tx, bid.value), clashes: await siteClashes(tx, bid.value),
          } : undefined,
          // Rule 179 — the shop's own mailbox, which carries replies to a customer who left.
          mailbox: await (async () => { const a = await liveMailAccount(tx, bid.value); return a && a.needsAttention === null ? a.address : null; })(),
          // Rule 182 — the store's theme editor with the chat's embed switched on, where this installation has the app.
          shopifyEmbed: deps.shopifyEmbedApp ? shopifyEmbedLink((await liveShopifyConnection(tx, bid.value))?.shop ?? null, deps.shopifyEmbedApp) : null,
        };
      }) : null;
      const tgCode = screen === 'telegram' && bid.ok && deps.telegramBot ? await withTenantTx(deps.db, bid.value, (tx) => telegramCode(tx, bid.value)) : null;
      // the greeting a /start gets, word for word, for whoever signs it (greeting.ts)
      const tgName = screen === 'telegram' && bid.ok ? (await withTenantTx(deps.db, bid.value, (tx) => sql<{ name: string }>`select name from businesses where id = ${bid.value}::uuid`.execute(tx))).rows[0]?.name ?? '' : '';
      const tgGreeting = greetingText((GREETING_LOCALES as readonly string[]).includes(locale) ? locale as GreetingLocale : 'en').split('{business}').join(tgName || '…');
      const liveMark = bid.ok ? await channelsMark(deps.db, bid.value) : null;
      // 0215 — TikTok: the account she connected, read for its screen.
      const tt = screen === 'tiktok' && bid.ok && tiktokReady() ? await withTenantTx(deps.db, bid.value, (tx) => liveTikTokAccount(tx, bid.value)) : null;
      // Rule 201 — TikTok Shop: the shop she connected, read for its screen.
      const tts = screen === 'tiktok_shop' && bid.ok && tiktokShopReady() ? await withTenantTx(deps.db, bid.value, (tx) => liveTikTokShopAccount(tx, bid.value)) : null;
      return reply.code(emailKept || websiteKept ? 422 : 200).type('text/html; charset=utf-8').send(page(req, {
        title: channelScreenTitle(locale, screen), active: 'channels',
        bodyHtml: renderChannelScreen(screen, data, locale, flash, personOf(s), {
          ...(accounts ? { accountsHtml: renderAccounts(accounts, locale, personOf(s), inbound, 'mail') } : {}),
          ...(accounts?.mail && !accounts.mail.needsAttention ? { mailDisconnect: { address: accounts.mail.address } } : {}),
          ...(emailKept ? { emailKept } : {}),
          inbound, ...(yours ? { yourAccountsHtml: renderYourAccounts(yours, locale) } : {}), metaReview: deps.metaReview ?? null,
          chatPage: { served: deps.chatIngest !== undefined, url: chatKey ? `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/chat/${chatKey}` : null },
          ...(site && chatKey ? { website: { look: site.look, business: site.business,
            logo: site.logo ? `/chat/${chatKey}/logo?at=${site.logo.at.getTime()}` : null, kept: websiteKept, site: site.knows, mailbox: site.mailbox, shopifyEmbed: site.shopifyEmbed } } : {}),
          telegram: { served: deps.telegramBot !== undefined, url: tgCode && deps.telegramBot ? `https://t.me/${deps.telegramBot.username}?start=${tgCode}` : null, greeting: tgGreeting },
          tiktok: { served: tiktokReady() !== null, account: tt ? { username: tt.username, needsAttention: tt.needsAttention !== null, euMessages: tt.euMessages, euLastAt: tt.euLastAt } : null },
          tiktokShop: { served: tiktokShopReady() !== null, account: tts ? { shopName: tts.shopName, region: tts.region, needsAttention: tts.needsAttention } : null },
        }),
        // CH1 — the screen says when a first message arrives, or a connection changes.
        ...(liveMark ? { live: liveRegion(locale, channelsWatch(liveMark)) } : {}),
      }));
  };
  for (const screen of CHANNEL_SCREENS) {
    if(screen==='alerts') continue;
    app.get(settingsHref(channelScreenHref(screen)), async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      return channelScreenPage(req, reply, s, screen);
    });
  }
  /**
   * Rule 104 — E-mail's ONE Save: the sending domain, the key name of its signature record and, where a first e-mail
   * can leave, the most first e-mails a day. Everything is checked first; a refusal sends the page back with what was
   * typed and the reason under its field, and nothing is saved. Then the same writes the older routes make
   * (`setSendingDomain`, `setOutreach`), each only where its value changed. Owner-only, as they are.
   */
  app.post(EMAIL_SAVE, async (req, reply) => {
    const sess = await ownerOnly(req, reply, 'outreach', channelScreenHref('email'));
    if (!sess) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const bid = parseBusinessId(sess.businessId);
    if (!bid.ok) return flashTo(reply, channelScreenHref('email'), 'domain.flash.failed');
    const typed = { domain: String(b['domain'] ?? '').trim(), selector: String(b['selector'] ?? '').trim(), ...(typeof b['cap'] === 'string' ? { cap: b['cap'].trim() } : {}) };
    const domain = typed.domain.toLowerCase();
    const selector = typed.selector.toLowerCase() || 'nomi';
    const now = await withTenantTx(deps.db, bid.value, async (tx) => ({ domain: await sendingDomain(tx, bid.value), email: (await outreachSettings(tx, bid.value)).get('email') }));
    // An empty domain where none was ever saved is nothing to save; emptied where one is saved is a refusal.
    const domainGiven = domain !== '' || now.domain !== null;
    const shaped = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain) && /^[a-z0-9][a-z0-9-]*$/.test(selector);
    const cap = typed.cap === undefined ? undefined : typed.cap === '' ? null : /^\d{1,5}$/.test(typed.cap) && Number(typed.cap) >= 1 ? Number(typed.cap) : false;
    const errors = {
      ...(domainGiven && !shaped ? { domain: t(locale, 'domain.flash.invalid') } : {}),
      ...(cap === false ? { cap: t(locale, 'outreach.flash.failed') } : {}),
    };
    if (Object.keys(errors).length) return channelScreenPage(req, reply, sess, 'email', { ...typed, errors });
    const domainChanged = domainGiven && (now.domain?.domain !== domain || now.domain.dkimSelector !== selector);
    const capChanged = cap !== undefined && cap !== false && (now.email?.dailyCap ?? null) !== cap;
    await withTenantTx(deps.db, bid.value, async (tx) => {
      if (domainChanged) await setSendingDomain(tx, bid.value, { domain, dkimSelector: selector, by: personOf(sess).name });
      if (capChanged) await setOutreach(tx, bid.value, { channel: 'email', enabled: now.email?.enabled === true, by: personOf(sess).name, dailyCap: cap as number | null });
    });
    return flashTo(reply, channelScreenHref('email'), domainChanged ? 'domain.flash.saved' : 'set.flash.saved');
  });
  // THE WARMTH RUN, phase 7 — My business is a menu; each row's value is read
  // through the loader of the page it opens (`loadBusinessMenu`).
  // …and the screens a level down, each one former section of the page,
  // unchanged in substance: where customers reach you (the channels' one
  // home), who may be messaged, going live, what is promised, how you sell.
  /**
   * The switchboard (Settings › Channels) — each tool's state for the board. `none`: this installation has no client
   * for it, or (payments) the workspace's country or kind cannot use it. Read only.
   */
  const boardTools = async (businessId: BusinessId): Promise<BoardTools> => {
    const f = await withTenantTx(deps.db, businessId, (tx) => boardToolFacts(tx, businessId, deps.stripeConnect ? deps.stripeConnect.config.live : null));
    const ledger = (system: string, offered: boolean): BoardState => {
      const st = f.books[system];
      return st === 'connected' ? 'on' : st === 'connect_again' || st === 'stopped' ? 'attention' : offered ? 'off' : 'none';
    };
    const payments = Boolean(deps.stripeConnect) && booksShown() && !f.practice && (f.country === 'GB' || f.country === 'US');
    return {
      shopify: f.shopify ? 'on' : deps.credentialKey ? 'off' : 'none',
      catalogue: f.catalogue ? 'on' : 'off',
      stripe: f.stripe ? 'on' : payments ? 'off' : 'none',
      xero: ledger('xero', xeroReady()), quickbooks: ledger('quickbooks', qboReady()),
      odoo: ledger('odoo', Boolean(deps.credentialKey)), sheets: ledger('sheets', sheetsReady()),
    };
  };
  const BUSINESS_SCREEN_TITLE: Readonly<Record<BusinessScreen, (locale: Locale) => string>> = {
    channels: (l) => t(l, 'side.channelsAll'), allowlist: (l) => t(l, 'allowlist.title'),
    ready: (l) => t(l, 'business.row.live'), promises: (l) => t(l, 'settingsArea.promises'),
    how: (l) => t(l, 'factory.sellhow.title'),
  };
  // Jury fix B12 — after how many days an order's stage is too old for the assistant to tell: its own page.
  app.get(ORDERS_PAGE, authed('factory', async (s, req, locale, reply) => {
    return { title: t(locale, 'pr.b12.orders'), bodyHtml: renderOrdersPage(locale,
      await loadOrderStaleDays(deps.db, s.businessId), takeFlash(req, reply), personOf(s).isOwner) };
  }));
  app.post(ORDERS_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', BUSINESS_SCREEN_PATH.promises);
    if (!s) return reply;
    const r = await saveOrderStaleDays(deps.db, s.businessId, ((req.body ?? {}) as Record<string, unknown>)['order_stale_days']);
    return r === 'saved' ? flashTo(reply, `${BUSINESS_SCREEN_PATH.promises}#orders`, 'hs.flash.saved')
      : r === 'bad_days' ? flashTo(reply, ORDERS_PAGE, 'pr.b12.flash.badDays') : reply.redirect(BUSINESS_SCREEN_PATH.promises);
  });
  app.post(PROMISES_SAVE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', BUSINESS_SCREEN_PATH.promises);
    if (!s) return reply;
    const r = await submitPromises(deps.db, s.businessId, (req.body ?? {}) as Record<string, unknown>, personOf(s).id, localeOf(req));
    const at = `${BUSINESS_SCREEN_PATH.promises}#returns`;
    return r === 'gone' ? reply.redirect(BUSINESS_SCREEN_PATH.promises)
      : flashTo(reply, at, r === 'held' ? 'hs.flash.savedHeld' : r === 'too_long' ? 'pr.d16.flash.tooLong' : 'hs.flash.saved');
  });
  app.get(BUSINESS_SCREEN_PATH.promises, authed('factory', async (s, req, locale, reply) =>
    ({ title: BUSINESS_SCREEN_TITLE.promises(locale), bodyHtml: await promisesBody(s, locale, takeFlash(req, reply)) })));
  for (const screen of Object.keys(BUSINESS_SCREEN_PATH) as BusinessScreen[]) {
    if(screen==='how'||screen==='promises') continue;
    app.get(settingsHref(BUSINESS_SCREEN_PATH[screen]), authed('factory', async (s, req, locale, reply) => {
      const flash = takeFlash(req, reply);
      const [view, menu] = await Promise.all([
        loadFactory(deps.db, s.businessId, whatsappConfigured, await businessOffer(s.businessId), { rehearse: screen === 'ready' }),
        Promise.resolve(undefined),
      ]);
      // KS6 — the approval the first connection waits for leads the channels' home.
      const bid = parseBusinessId(s.businessId);
      const approval = screen === 'channels' && bid.ok
        ? await withTenantTx(deps.db, bid.value, (tx) => approvalState(tx, bid.value)).catch(() => null) : null;
      // Rule 104 — technical details are the Channels page's last section, for whoever their page was for.
      const technical = screen === 'channels' && technicalFor(s)
        ? renderTechnicalSection(locale, await technicalParts(s), (req.query as { open?: unknown } | undefined)?.open === 'technical') : '';
      // The switchboard — where each selling and bookkeeping tool stands, beside the places customers write.
      const tools = screen === 'channels' && bid.ok ? await boardTools(bid.value).catch(() => null) : null;
      // Jury fix D3 — Go live is one page: the one list (D1), then Start and Stop, and what waits on others.
      const goLive = screen === 'ready' && bid.ok ? await goLiveExtras(s, bid.value, locale) : null;
      return { title: BUSINESS_SCREEN_TITLE[screen](locale),
        bodyHtml: renderBusinessScreen(screen, menu ? { ...view, menu } : view, locale, flash, personOf(s),
          { ...(approval ? { approvalHtml: renderApprovalCard(approval, locale, personOf(s), deps.legalContact ?? null) } : {}),
            ...(technical ? { technicalHtml: technical } : {}), ...(tools ? { tools } : {}), ...(goLive ? { goLive } : {}),
            ...(screen === 'channels' ? { metaReview: deps.metaReview ?? null } : {}) }) };
    }));
  }

  // M20.3 — going live, and coming back. Both go through the EXISTING service:
  // `activate` re-runs its own preconditions and refuses with the same blocker
  // codes My factory already shows, and both write channel_audit themselves.
  // Post/Redirect/Get, so a refresh never re-fires the most consequential
  // action in the product.
  // Phase 7 — the notice lands on the screen that holds the control: going
  // live and the Stop on Before-talking-to-customers, the list and who gets
  // replies on its own screen.
  const READY = BUSINESS_SCREEN_PATH.ready;
  const LISTED = BUSINESS_SCREEN_PATH.allowlist;
  const factoryFlash = (reply: FastifyReply, key: MessageKey, params?: Record<string, string | number>, to: string = READY) =>
    flashTo(reply, to, key, params);

  app.post('/app/business/activate', async (req, reply) => {
    // OWNER ONLY: the one step that cannot be undone — a buyer who has been
    // written to has been written to.
    const s = await ownerOnly(req, reply, 'messaging_activation', READY);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(READY);
    const r = await activate(deps.db, bid.value, personOf(s).id, { providerConfigured: whatsappConfigured });
    // A refusal names the same blocker the page was already showing, so the
    // owner never sees a reason that contradicts what they just read.
    return r.ok
      ? factoryFlash(reply, 'activation.flash.activated')
      : factoryFlash(reply, `activation.blocker.${r.code}` as MessageKey);
  });

  // M20.4 (F-06) — the owner decides who may be reached. Reuses the existing
  // allowlist services (they normalise the number and write channel_audit); this
  // adds no model and no permission system. Every flash below is derived from
  // what the service actually persisted, never assumed.
  app.post('/app/business/allowlist/add', async (req, reply) => {
    // Phase 4 — who may be written to during the pilot is the owner's call.
    const s = await ownerOnly(req, reply, 'messaging_activation', LISTED);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(LISTED);
    const b = (req.body ?? {}) as { phone?: string; label?: string };
    const label = String(b.label ?? '').trim() || null;
    const r = await addToAllowlist(deps.db, bid.value, String(b.phone ?? ''), label, personOf(s).id);
    return r.ok
      ? factoryFlash(reply, 'allowlist.flash.added', { who: label ?? r.phone }, LISTED)
      : factoryFlash(reply, 'allowlist.flash.invalid', undefined, LISTED);
  });

  app.post('/app/business/allowlist/remove', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', LISTED);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(LISTED);
    const phone = String((req.body as { phone?: string } | undefined)?.phone ?? '');
    const r = await archiveFromAllowlist(deps.db, bid.value, phone, personOf(s).id);
    return r.ok
      ? factoryFlash(reply, 'allowlist.flash.removed', { who: r.phone }, LISTED)
      : factoryFlash(reply, 'allowlist.flash.invalid', undefined, LISTED);
  });

  app.post('/app/business/deactivate', async (req, reply) => {
    // OWNER ONLY: the one step that cannot be undone — a buyer who has been
    // written to has been written to.
    const s = await ownerOnly(req, reply, 'messaging_activation', READY);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(READY);
    await deactivate(deps.db, bid.value, personOf(s).id, 'owner stopped messaging');
    return factoryFlash(reply, 'activation.flash.deactivated');
  });

  // WA (0120) — the end of pilot mode, and back: owner-only, like going live —
  // each decides who on WhatsApp may get a reply.
  for (const [path, on] of [['/app/business/pilot/end', false], ['/app/business/pilot/resume', true]] as const) {
    app.post(path, async (req, reply) => {
      const s = await ownerOnly(req, reply, 'messaging_activation', LISTED);
      if (!s) return reply;
      const bid = parseBusinessId(s.businessId);
      if (!bid.ok) return reply.redirect(LISTED);
      const r = await setPilotMode(deps.db, bid.value, personOf(s).id, on);
      // Jury fix D3 — the switch is on Go live: the notice lands there.
      return factoryFlash(reply, r === 'not_active' ? 'pilot.flash.not_active' : on ? 'pilot.flash.resumed' : 'pilot.flash.ended');
    });
  }

  // 0070 — the owner's Stop, on EVERY channel, and Start. Owner-only, like
  // turning WhatsApp on and off: each decides whether anything the assistant
  // writes can reach a buyer. Separate from WhatsApp's switch on purpose —
  // Start never skips WhatsApp's own checklist, and Stop binds the channels
  // that have no switch of their own.
  app.post('/app/business/stop-assistant', async (req, reply) => {
    // Phase 9 (rule 13) — pressed on the assistant's own page, the notice lands there.
    const from=(req.body as {from?:unknown}|undefined)?.from;
    const to = from === 'assistant' ? READY : from === 'employee' ? `${ASSISTANT_HOME}#stop` : READY;
    const s = await ownerOnly(req, reply, 'messaging_activation', to);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(to);
    const r = await stopAssistant(deps.db, bid.value, personOf(s).id);
    return factoryFlash(reply, r === 'stopped' ? 'assistant.stop.flash.stopped' : 'assistant.stop.flash.already', undefined, to);
  });
  app.post('/app/business/start-assistant', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', READY);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(READY);
    const r = await startAssistant(deps.db, bid.value, personOf(s).id);
    return factoryFlash(reply, r === 'started' ? 'assistant.stop.flash.started' : 'assistant.stop.flash.alreadyStarted');
  });
}
