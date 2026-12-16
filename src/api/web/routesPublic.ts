import { ASSISTANT_OLD_PREFIXES, ASSISTANT_PAGE_NOW, assistantMoved } from './settingsNavigation.js';
import { selfServeTrialDays, sitePricing } from '../../db/billing.js';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { LOCALES, type Locale } from '../../core/owner/i18n/locale.js';
import { withTenantTx } from '../../db/client.js';
import { keptFace } from '../../db/faces.js';
import { loadProof, renderProof, notFoundPage } from './proof.js';
import { loadProformaPage, renderProformaPage } from './proforma.js';
import { resolveInvoiceLink } from '../../db/invoiceLinks.js';
import { zoneOf } from '../../db/zone.js';
import { invoicePdfViewOf } from '../../db/invoiceSending.js';
import { invoicePdf, invoicePdfFilename } from '../../core/books/invoicePdf.js';
import { renderPrivacy, renderDataDeletion, renderLegalTerms, renderCookies, renderRefunds } from './legal.js';
import { renderSite, renderSitePage, appAddress, type SiteInput } from '../site/site.js';
import { SITE_SLUGS } from '../site/shell.js';
import { renderRequestPage, renderRequestSent, checkRequest, type RequestValues, type RequestError } from '../site/request.js';
import { keepSiteRequest, markSiteRequestTold } from '../../db/siteRequests.js';
import { notifyOperatorOfSiteRequest } from '../../pipeline/notify.js';
import { SERVICE_WORKER, appManifest, OFFLINE_PATH } from './phone.js';
import { renderOffline } from './offlinePage.js';
import { APP_ICONS, FAVICON_ICO, MAIL_SEAL_PNG } from './appIcons.js';
import { applyUnsubscribe, claimFrom, renderUnsubscribe, renderUnsubscribed } from './unsubscribe.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { suppressionFor } from '../../core/outreach/events.js';
import { suppress as suppressIdentityRow } from '../../db/contacts.js';
import { normalizeIdentity } from '../../core/outreach/consent.js';
import { parseInboundMail } from '../../channels/email/inbound.js';
import { recordEmailReply } from '../../pipeline/emailReply.js';
import { servedProductPhoto } from '../../db/productPhotos.js';
import { servedReplyFile } from '../../db/replyFiles.js';
import { parseBusinessId } from '../../core/types/ids.js';
import {
  assetAt,
} from './layout.js';
import { mountWebChat } from './webChat.js';
import { renderClosed } from './erasure.js';
import { decoded } from './session.js';
import { dayKey } from '../../core/owner/i18n/format.js';
import { BOT_CHECK_WIDGET } from './botCheck.js';
import { publicFetcher } from '../../net/publicFetch.js';
import { siteIconReader } from '../../net/siteIcon.js';
import { claimSignupThrottle } from '../../db/signupGuard.js';
import { sendLessonFile } from './helpLessons.js';
import {
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerPublicRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    botCheck,
    botWidget,
    callerOf,
    html,
    legalFacts,
    localeOf,
    onSiteHost,
    sessionOf,
    signupModeNow,
    signupThrottle,
    siteOf,
    writeCookie,
  } = kit;

    // Jury fix E12: the assistant's pages moved under /app/assistant. Pages answer with a redirect (302, as every
  // moved page here, `movedPage`), forms with 308 (method and fields kept), so a bookmark or a page drawn before the move still lands where it should.
  for (const prefix of ASSISTANT_OLD_PREFIXES) for (const url of [prefix, `${prefix}/*`]) {
    app.route({ method: ['GET', 'HEAD', 'POST'], url, handler: async (req, reply) => {
      // A stranger is sent to log in, as from every other address (M35): where a page went is not told to them.
      if (!sessionOf(req)) return reply.redirect('/login');
      const to = assistantMoved(req.url) ?? ASSISTANT_PAGE_NOW;
      return reply.redirect(to, req.method === 'POST' ? 308 : 302);
    } });
  }

  // ── M35 · the proof link: the ONE public page inside the app ─────────────
  //
  // No session, no login, and deliberately no way back into the app: a buyer
  // who tapped one would meet a login screen and learn there is an app here.
  // It must survive being forwarded and read on a stranger's phone.
  //
  // 404 — NEVER 403 — for unknown, revoked, or deleted. A 403 confirms the
  // quote exists, which tells whoever is guessing that they guessed right and
  // were merely unauthorised. `loadProof` returns null for every failure so
  // this handler cannot accidentally distinguish them.
  /**
   * M40.2 — bounces and complaints, from the sending provider.
   *
   * MOUNTED ONLY WHEN CONFIGURED, exactly as the WhatsApp webhook is: without a
   * shared secret there is nothing to verify a caller with, and an unverified
   * endpoint that writes permanent suppressions is a way for anyone on the
   * internet to remove her buyers one address at a time. Absent is 404.
   *
   * THE TENANT COMES FROM THE MESSAGE, NOT FROM THE URL. Each send carries the
   * same signed token its unsubscribe link uses, the provider echoes it back on
   * every event, and the webhook reads business, channel and address out of the
   * signature. One mechanism, two uses — a second scheme for the same fact is
   * a second thing to keep true.
   */
  if (deps.emailWebhookSecret) {
    /**
     * G14 — ITS OWN SCOPE, WITH ITS OWN PARSER.
     *
     * A signature is computed over the BYTES the provider sent. This route
     * re-serialised the parsed body and hashed that, which agrees with the
     * provider only by luck — key order, spacing and unicode escapes are all
     * free to differ. Worse, in live mode the Command Center is mounted on the
     * ingress app, whose JSON parser hands every route a STRING: the code then
     * hashed `JSON.stringify("{...}")` and no real event could ever verify.
     *
     * Fastify encapsulates content-type parsers in the scope that declares
     * them, so this keeps the raw body here without changing how any other
     * route is parsed, in either mode.
     */
    void app.register(async (scope) => {
      // The inherited parser first: Fastify refuses to add a second one for a
      // type already handled in the chain, and BOTH modes have one — the
      // framework's own in deployment mode, the ingress app's in live mode.
      scope.removeContentTypeParser('application/json');
      scope.addContentTypeParser('application/json', { parseAs: 'string' }, (_r, body, done) => done(null, body));
      /**
       * The raw body, when its signature is good; null when it is not. ONE
       * check for both e-mail routes: a second copy is where a timing-unsafe
       * comparison or a re-serialised body would come back.
       */
      const signedBody = (req: FastifyRequest): string | null => {
        const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
        const given = String(req.headers['x-webhook-signature'] ?? '');
        const expected = createHmac('sha256', deps.emailWebhookSecret!).update(rawBody).digest('base64url');
        const a = Buffer.from(given); const b = Buffer.from(expected);
        return a.length === b.length && timingSafeEqual(a, b) ? rawBody : null;
      };

      /**
       * C4.c — HIS ANSWER. Signed like the events route; the tenant comes from
       * the mail he quoted, never from the request (`recordEmailReply`).
       *
       * 404 on a bad signature, exactly as the events route, so the two cannot
       * be told apart from outside. 200 on everything after it, including a
       * payload that is not a mail or a thread we never sent: a provider that
       * sees an error retries, and retrying cannot make either of those true.
       * Only a failure to WRITE is an error — that one is worth a retry.
       */
      scope.post('/hooks/email/inbound', async (req, reply) => {
        const rawBody = signedBody(req);
        if (rawBody === null) return reply.code(404).send();
        let parsed: unknown;
        try { parsed = JSON.parse(rawBody); } catch { return reply.code(200).send({ ok: true }); }
        const mail = parseInboundMail(parsed);
        if (!mail) return reply.code(200).send({ ok: true });
        const r = await recordEmailReply(deps.db, mail);
        return reply.code(200).send({ ok: true, outcome: r.outcome });
      });

      scope.post('/hooks/email', async (req, reply) => {
      const rawBody = signedBody(req);
      if (rawBody === null) return reply.code(404).send();

      let parsed: unknown;
      try { parsed = JSON.parse(rawBody); } catch { return reply.code(200).send({ ok: true }); }
      const events = (parsed as { events?: unknown })?.events;
      if (!Array.isArray(events)) return reply.code(200).send({ ok: true });

      for (const raw of events) {
        // A provider that adds a null, a number or a string to the array must
        // not take the endpoint down: a 500 makes it replay a batch that has
        // already written permanent rows.
        if (typeof raw !== 'object' || raw === null) continue;
        const e = raw as { type?: unknown; permanent?: unknown; tag?: unknown; detail?: unknown };
        if (typeof e.type !== 'string' || typeof e.tag !== 'string') continue;
        const claim = claimFrom(deps.sessionSecret, e.tag);
        if (!claim) continue;
        const reason = suppressionFor({
          type: e.type,
          permanent: e.permanent === true,
          recipient: claim.identity,
          detail: typeof e.detail === 'string' ? e.detail : null,
        });
        // An event we do not recognise, or a soft bounce, does NOTHING. The
        // failure mode of guessing is a permanent suppression nobody asked for.
        if (!reason) continue;
        const bid = parseBusinessId(claim.businessId);
        if (!bid.ok) continue;
        // G14 — NORMALISED, like every other write of an identity. A provider
        // that echoes 'Ahmed@Example.COM' would otherwise write a second
        // suppression row that no send ever matches, and the address would
        // keep receiving mail it asked to stop.
        const identity = normalizeIdentity(claim.channel, claim.identity);
        if (!identity.ok) continue;
        // …and GUARDED, the way the unsubscribe page is: a tenant that no
        // longer exists must not turn one bad row into a 500 the provider
        // retries against rows that are already permanent.
        try {
          await withTenantTx(deps.db, bid.value, (tx) => suppressIdentityRow(tx, bid.value, {
            channel: claim.channel, identity: identity.value, reason,
            detail: typeof e.detail === 'string' ? e.detail.slice(0, 200) : null,
          }));
        } catch { continue; }
      }
      // Always 200 once the signature is good: a provider that gets an error
      // retries the batch, and a batch that half-succeeded would be replayed
      // against rows that are already permanent.
      return reply.code(200).send({ ok: true });
      });
    });
  }

  /**
   * M40.2 — one-click unsubscribe.
   *
   * GET RENDERS, POST ACTS, and that split is not tidiness. Mail providers,
   * link scanners and security proxies fetch every URL in a message before a
   * human sees it; a GET that unsubscribed would empty her list on delivery,
   * silently, and every suppression it wrote would be permanent.
   *
   * RFC 8058's one-click POST from the mail client lands on the same route.
   *
   * THE TOKEN IS A QUERY PARAMETER, NOT A PATH SEGMENT, and that is the router
   * rather than a preference: Fastify caps a path parameter at 100 characters
   * and these are longer. Raising the cap is a SERVER option, which every place
   * that builds an app would have to remember to set — and forgetting it would
   * turn every unsubscribe link into a 414 in production while the tests that
   * set it stayed green. A query string has no such cap and no such footgun.
   */
  // S7 (Phase 5, item 22) — the business's chat page, where the composition gives it a way in (the messaging path).
  if (deps.chatIngest) mountWebChat(app, { db: deps.db, writeCookie, ingest: deps.chatIngest, localeOf, siteIcon: siteIconReader(deps.storeFetcher ?? publicFetcher) });

  app.get('/u', async (req, reply) => {
    const token = String((req.query as { t?: string }).t ?? '');
    const claim = claimFrom(deps.sessionSecret, token);
    if (!claim) return reply.code(404).type('text/html; charset=utf-8').send(notFoundPage(localeOf(req), 'unsubscribe'));
    return reply.type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(renderUnsubscribe(claim, token));
  });

  app.post('/u', async (req, reply) => {
    const token = String((req.query as { t?: string }).t ?? '')
      || String((req.body as { t?: string } | undefined)?.t ?? '');
    const claim = claimFrom(deps.sessionSecret, token);
    if (!claim) return reply.code(404).type('text/html; charset=utf-8').send(notFoundPage(localeOf(req), 'unsubscribe'));
    // The result is not shown to him. Whether the write succeeded or the
    // database was unreachable, the page he sees is the same — an error here
    // would tell a visitor something about a tenant he has no business knowing,
    // and would invite him to try again on a link that already worked.
    await applyUnsubscribe(deps.db, claim);
    return reply.type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(renderUnsubscribed(claim.locale));
  });

  app.get('/p/:token', async (req, reply) => {
    const token = String((req.params as { token: string }).token ?? '');
    const view = token.length >= 32 ? await loadProof(deps.db, token) : null;
    if (!view) return reply.code(404).type('text/html; charset=utf-8').send(notFoundPage(localeOf(req), 'proof'));
    return reply.type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(renderProof(view));
  });

  // Phase 2d (0152) — a product's photo, for the provider that delivers a sent one (and the owner's product page):
  // the bytes and their type, nothing else; 404 for every failure alike; never cached, so a removed photo is gone.
  app.get('/media/:token', async (req, reply) => {
    const token = String((req.params as { token: string }).token ?? '');
    // 0247 — or a picture a person attached in a conversation (the same address shape, another table).
    const own = /^[A-Za-z0-9_-]{32,}$/.test(token) ? await servedProductPhoto(deps.db, token) : null;
    const sent = own || !/^[A-Za-z0-9_-]{32,}$/.test(token) ? null : await servedReplyFile(deps.db, token);
    const photo = own ?? (sent && sent.kind === 'image' ? sent : null);
    if (!photo) return reply.code(404).type('text/plain; charset=utf-8').header('cache-control', 'no-store').send('Not found');
    return reply.type(photo.mediaType)
      .header('cache-control', 'no-store')
      .header('x-content-type-options', 'nosniff')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .header('content-disposition', 'inline')
      .send(photo.bytes);
  });

  // 0247 — a file, a voice message or a GIF a person sent in a conversation, for the provider that delivers it (and
  // the conversation page): the bytes, their type and their name, nothing else; 404 for every failure alike. The name
  // in the address must be the file's own, so one address is one file.
  app.get('/media/:token/:name', async (req, reply) => {
    const { token, name } = req.params as { token: string; name: string };
    const file = /^[A-Za-z0-9_-]{32,}$/.test(String(token ?? '')) ? await servedReplyFile(deps.db, token) : null;
    if (!file || file.filename !== name) return reply.code(404).type('text/plain; charset=utf-8').header('cache-control', 'no-store').send('Not found');
    return reply.type(file.mediaType)
      .header('cache-control', 'no-store')
      .header('x-content-type-options', 'nosniff')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .header('content-security-policy', "default-src 'none'; sandbox")
      .header('content-disposition', `${file.kind === 'document' ? 'attachment' : 'inline'}; filename="${file.filename}"`)
      .send(file.bytes);
  });

  // Phase 2c (0151) — the proforma as a page the customer opens: the same rules as the price link above.
  app.get('/pi/:token', async (req, reply) => {
    const token = String((req.params as { token: string }).token ?? '');
    const view = token.length >= 32 ? await loadProformaPage(deps.db, token) : null;
    if (!view) return reply.code(404).type('text/html; charset=utf-8').send(notFoundPage(localeOf(req), 'proforma'));
    return reply.type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(renderProformaPage(view));
  });

  /**
   * 0226 — the invoice's PDF, for the channel that fetches it (and for the customer who kept the address, two weeks).
   * Rendered from the invoice's rows each time; nothing is stored. Unknown, expired or erased: 404, plain, no page.
   */
  app.get('/inv/:token/:name', async (req, reply) => {
    const { token, name } = req.params as { token: string; name: string };
    const found = await resolveInvoiceLink(deps.db, token);
    const bid = found ? parseBusinessId(found.businessId) : null;
    if (!found || !bid?.ok) return reply.code(404).type('text/plain; charset=utf-8').header('cache-control', 'no-store').send('Not found');
    const view = await withTenantTx(deps.db, bid.value, async (tx) => invoicePdfViewOf(tx, bid.value, found.invoiceId, dayKey(new Date(), await zoneOf(tx, bid.value))));
    const bytes = view ? invoicePdf(view) : null;
    if (!view || !bytes || decoded(name) !== invoicePdfFilename(view.key)) {
      return reply.code(404).type('text/plain; charset=utf-8').header('cache-control', 'no-store').send('Not found');
    }
    return reply.type('application/pdf')
      .header('content-disposition', `inline; filename="${invoicePdfFilename(view.key)}"`)
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(Buffer.from(bytes));
  });
  app.get('/privacy', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(renderPrivacy(localeOf(req), deps.legalContact ?? null, legalFacts, siteOf(req), deps.operatorPerson ?? null)));
  app.get('/data-deletion', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(renderDataDeletion(localeOf(req), deps.legalContact ?? null, legalFacts, siteOf(req), deps.operatorPerson ?? null)));
  app.get('/terms', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(renderLegalTerms(localeOf(req), deps.legalContact ?? null, siteOf(req), deps.operatorPerson ?? null)));
  app.get('/cookies', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(renderCookies(localeOf(req), deps.legalContact ?? null, legalFacts, siteOf(req), deps.operatorPerson ?? null)));
  // The refund terms: the trial clause only while a self-serve trial is set. A database that does not answer leaves
  // the clause out — the page then promises less, never something nobody is given.
  app.get('/refunds', async (req, reply) => {
    let trialDays: number | null = null;
    try { trialDays = await selfServeTrialDays(deps.db); } catch (e) { req.log.warn({ err: e }, 'refunds: the trial could not be read'); }
    return reply.type('text/html; charset=utf-8').send(renderRefunds(localeOf(req), deps.legalContact ?? null, { trialDays }, siteOf(req), deps.operatorPerson ?? null));
  });
  // 0126 — after a workspace is closed: signed out, and told what happened. Reads nothing.
  app.get('/closed', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(renderClosed(localeOf(req), siteOf(req))));

  // ── The stylesheets (V1 close-out) and the one script (CC-26) ───────────
  // Named by their content, so this build's own address is kept by a browser
  // for good; an address from an earlier build gets this build's text, not
  // kept. Anything else is not found. Public: the door needs its rules before
  // anyone has signed in, and they are the same text for everyone.
  // G5b — what a phone needs to hold Nomi: its worker (never cached, so a new
  // build's replaces it), the install manifest, and the home-screen icons.
  app.get('/sw.js', async (_req, reply) => reply
    .header('cache-control', 'no-cache').header('x-content-type-options', 'nosniff')
    .header('service-worker-allowed', '/').type('text/javascript; charset=utf-8').send(SERVICE_WORKER));
  // Rule 191 — the page the worker keeps, shown when an installed Nomi opens with no connection. Reads nothing.
  // The worker asks for it in the page's language (`?l=`, from `/sw.js?l=`), since it sends no cookie.
  const offlineLocale = (req: FastifyRequest): Locale => {
    const l = String((req.query as { l?: unknown } | undefined)?.l ?? '');
    return (LOCALES as readonly string[]).includes(l) ? l as Locale : localeOf(req);
  };
  app.get(OFFLINE_PATH, async (req, reply) => reply
    .header('cache-control', 'no-cache').header('x-robots-tag', 'noindex').type('text/html; charset=utf-8').send(renderOffline(offlineLocale(req))));
  app.get('/manifest.webmanifest', async (_req, reply) => reply
    .header('cache-control', 'public, max-age=3600').type('application/manifest+json').send(appManifest()));
  const ICON_FILES = { 'icon-192': '192', 'icon-512': '512', 'icon-maskable-512': 'maskable-512', 'apple-touch-icon': 'apple-touch' } as const;
  for (const [file, key] of Object.entries(ICON_FILES)) {
    app.get(`/assets/${file}.png`, async (_req, reply) => reply
      .header('cache-control', 'public, max-age=86400').header('x-content-type-options', 'nosniff').type('image/png').send(APP_ICONS[key]));
  }
  // Rule 169 — the seal at the head of Nomi's own mail (mail programs show no SVG). Public: a mail is read signed out.
  app.get('/assets/mail-seal.png', async (_req, reply) => reply
    .header('cache-control', 'public, max-age=86400').header('x-content-type-options', 'nosniff').type('image/png').send(MAIL_SEAL_PNG));
  app.get('/favicon.ico', async (_req, reply) => reply
    .header('cache-control', 'public, max-age=86400').header('x-content-type-options', 'nosniff').type('image/x-icon').send(FAVICON_ICO));
  /**
   * THE WARMTH RUN (2026-10-03) — a customer's photo, as kept (0123). Signed
   * in, and under the business's row security: another business's customer is
   * a 404 like a missing one. The address carries the photo's version, so the
   * browser keeps it for good and asks again only when it changes. Only the
   * four picture types the job keeps are ever served, and never sniffed.
   */
  app.get('/app/faces/:clientId', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.code(404).send();
    const kept = await withTenantTx(deps.db, bid.value, (tx) => keptFace(tx, (req.params as { clientId: string }).clientId)).catch(() => null);
    if (!kept) return reply.code(404).header('cache-control', 'private, no-store').send();
    const asked = String((req.query as { v?: string } | undefined)?.v ?? '');
    return reply.header('cache-control', asked === kept.version ? 'private, max-age=31536000, immutable' : 'private, no-cache')
      .header('x-content-type-options', 'nosniff').header('content-disposition', 'inline')
      .type(kept.type).send(kept.bytes);
  });
  // Rule 81 — the eight Help lessons and their stills: only names the folder holds, of the one shape.
  app.get('/assets/help/:file', async (req, reply) => sendLessonFile(req, reply));
  app.get('/assets/:file', async (req, reply) => {
    const found = assetAt((req.params as { file: string }).file);
    if (!found) return reply.callNotFound();
    return reply
      .header('cache-control', found.current ? 'public, max-age=31536000, immutable' : 'no-cache')
      .header('x-content-type-options', 'nosniff')
      .type(found.type)
      .send(found.body);
  });

  // ── Auth ────────────────────────────────────────────────────────────────
  // Phase 5 — on a site host, `/` is the site; everywhere else it is the door.
  // SITE (opening step 4) — the button is sign-up only while sign-up is open
  // in force, asked as the door asks it, on every request.
  const siteInput = async (req: FastifyRequest, path: '/' | '/site', noindex: boolean): Promise<SiteInput> => ({
    locale: localeOf(req), path, noindex, contact: deps.legalContact ?? null,
    signIn: (onSiteHost(req) ? appAddress(deps.publicBaseUrl, '/login') : null) ?? '/login',
    signUp: (await signupModeNow()) === 'open'
      ? (onSiteHost(req) ? appAddress(deps.publicBaseUrl, '/signup') : null) ?? '/signup' : null,
    // V9 — otherwise the button opens the request form, on the same host as the page.
    request: '/request',
    // 4.1 — the price, only from the plan the operator defined from Stripe, and only where payments are switched on
    // (a card can be saved); asked on every request, like the button. No plan, no section.
    pricing: deps.stripe ? await sitePricing(deps.db) : null,
  });
  const site = async (req: FastifyRequest, path: '/' | '/site', noindex: boolean): Promise<string> => renderSite(await siteInput(req, path, noindex));
  app.get('/', async (req, reply) =>
    onSiteHost(req)
      ? reply.type('text/html; charset=utf-8').send(await site(req, '/', false))
      : reply.redirect(sessionOf(req) ? '/app' : '/login'));
  // The same page on any host, for the owner to read before the DNS exists.
  app.get('/site', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(await site(req, '/site', true)));
  // The multi-page site (2026-12-04): every page under /site on any host, the preview; at the root on a site host.
  for (const page of SITE_SLUGS) {
    app.get(`/site/${page}`, async (req, reply) =>
      reply.type('text/html; charset=utf-8').send(renderSitePage(page, await siteInput(req, '/site', true))));
    app.get(`/${page}`, async (req, reply) => {
      if (!onSiteHost(req)) return reply.callNotFound();
      return reply.type('text/html; charset=utf-8').send(renderSitePage(page, await siteInput(req, '/', false)));
    });
  }
  /**
   * V9 (0253) — THE TRIAL REQUEST, while sign-up is by invitation. Open sign-up sends the visitor to sign-up instead.
   * POST only: nothing typed is ever in an address. Robot-checked three ways — the bot check where one is configured,
   * a field a person never fills (a filled one is thanked and dropped), and the sign-up's per-caller limits — then kept
   * and told to the operator by e-mail. "Sent" is its own address, so a reload sends nothing twice.
   */
  const siteHome = (req: FastifyRequest): string => (onSiteHost(req) ? '/' : '/site');
  const siteSignIn = (req: FastifyRequest): string => (onSiteHost(req) ? appAddress(deps.publicBaseUrl, '/login') : null) ?? '/login';
  const signUpAddress = (req: FastifyRequest): string => (onSiteHost(req) ? appAddress(deps.publicBaseUrl, '/signup') : null) ?? '/signup';
  app.get('/request', async (req, reply) => {
    if ((await signupModeNow()) === 'open') return reply.redirect(signUpAddress(req), 303);
    return html(reply, 200, renderRequestPage({ home: siteHome(req), signIn: siteSignIn(req), botCheck: botWidget }));
  });
  app.get('/request/sent', async (req, reply) =>
    html(reply, 200, renderRequestSent({ home: siteHome(req), signIn: siteSignIn(req) })));
  app.post('/request', async (req, reply) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string, max: number) => String(b[k] ?? '').trim().slice(0, max);
    const values: RequestValues = { email: str('email', 254), business: str('business', 120), sells: str('sells', 300), channels: str('channels', 200) };
    const again = (code: number, error: RequestError) =>
      html(reply, code, renderRequestPage({ home: siteHome(req), signIn: siteSignIn(req), botCheck: botWidget, values, error }));
    if (str('hp_leave_empty', 200)) return reply.redirect('/request/sent', 303);
    if (!signupThrottle.allow(callerOf(req), Date.now())) return again(429, 'slow');
    if (deps.signupGuard && !(await claimSignupThrottle(deps.db, 'caller', callerOf(req), deps.signupGuard.attemptsPerCaller).catch(() => false))) {
      return again(429, 'slow');
    }
    const wrong = checkRequest(values);
    if (wrong) return again(400, wrong);
    if (botCheck && !(await botCheck.verify(String(b[BOT_CHECK_WIDGET[botCheck.provider].field] ?? ''), callerOf(req)))) return again(400, 'robot');
    const kept = { email: values.email.toLowerCase(), business: values.business, sells: values.sells || null, channels: values.channels || null };
    let id: string;
    try {
      id = await keepSiteRequest(deps.db, kept);
    } catch {
      return again(503, 'failed');
    }
    // Told to the operator by e-mail; marked when it left. Where no mail goes (none configured, no owner sign-in, a
    // refusal), the request stays untold for `tools/site-requests.mjs`, and the operator hears of it as an error.
    const untold = (why: string): void => {
      if (!deps.reportError) return;
      const e = new Error(`a trial request from the site was kept but not e-mailed (${why}); run tools/site-requests.mjs`);
      e.name = 'SiteRequestUntold';
      void deps.reportError(e, 'web', { route: 'POST /request' }).catch(() => undefined);
    };
    if (!deps.systemMail) untold('no system mail');
    else {
      void notifyOperatorOfSiteRequest({ db: deps.db, mail: deps.systemMail }, deps.businessId, kept)
        .then(async (r) => { if (r === 'sent') await markSiteRequestTold(deps.db, id); else untold(r); })
        .catch(() => untold('failed'));
    }
    return reply.redirect('/request/sent', 303);
  });
}
