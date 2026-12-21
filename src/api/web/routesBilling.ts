import * as show from './values.js';
import { verifyStripeEvent } from '../../billing/stripe.js';
import { billingState, plansOnOffer, plansFor, ownPlan, chooseBilling, setStripeCustomer, setExtraCeiling, billingHoldReason, cardNeeded, billingRequiredOn } from '../../db/billing.js';
import { renderBilling, BILLING_CEILING_ACTION, OWN_KEY_ACTION, OWN_KEY_REMOVE_ACTION } from './billing.js';
import { ownKeyState, removeOwnKey, saveOwnKey } from '../../db/modelKeys.js';
import { isOwnProvider, keyShapeOk, lastFour, tryOwnKey } from '../../llm/ownKey.js';
import { encryptSecret } from '../../security/credentials.js';
import { handleStripeEvent } from '../../pipeline/billing.js';
import { ownerLoginEmail } from '../../db/backups.js';
import type { FastifyInstance } from 'fastify';
import { sql } from 'kysely';
import { withTenantTx } from '../../db/client.js';
import {
  billingMark,
  billingWatch,
} from './live.js';
import { renderComponents } from './components.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { liveRegion } from './flash.js';
import { renderAccount } from './account.js';
import { csvFile, csvFilename } from '../../core/owner/csv.js';
import { downloadName, loadExport, recordExport, EXPORT_SUBJECTS } from './dataExport.js';
import { zipWrite } from '../../net/zip.js';
import { makeBooksFile } from '../../db/booksExport.js';
import { makePapersArchive } from '../../db/papersCopy.js';
import { loadDataRights, renderDataRights } from './dataRights.js';
import {
  loginOfPerson,
} from '../../db/accounts.js';
import { loggableMessage } from '../../security/loggable.js';
import { PASSWORD_MIN } from '../../security/password.js';
import { t, outreachShown } from './say.js';
import {
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerBillingRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    accountName,
    authed,
    exportThrottle,
    flashTo,
    localeOf,
    ownerOnly,
    ownerPage,
    personOf,
    recoveryOn,
    sessionOf,
    takeFlash,
  } = kit;

    /**
   * A1 — "how do I sign in?" Her own e-mail, and her own password changed only
   * against the one she has now: a session left open on a shared computer must
   * not be enough to lock her out of her own factory.
   */
  // V1 step two — every component in every state, on one page, for review by
  // eye and by the screenshot tool. Signed-in, not owner-only: OWNER_ONLY is
  // the six business actions, and a page of buttons is not one of them.
  // Phase 9 — the component gallery is a developer's page: no link reaches it
  // (phase 3), and like the machine room only the installation's own workspace
  // gets it at all. Every other owner is told there is no such page.
  // The warmth run, phase 9 (V1-006) — and only where the installation serves
  // it (`componentGallery`, a local instance's switch): on a normal one the
  // owner of the installation's own workspace is told the same.
  app.get('/app/settings/components', {
    preHandler: async (req, reply) => {
      const s = sessionOf(req);
      if (s && (deps.componentGallery !== true || s.businessId !== deps.businessId)) return reply.callNotFound();
    },
  }, authed('settings', (_session, _request, locale) => renderComponents(locale)));

  /**
   * BILL (0117) — Billing: where the workspace stands, the plans, the doors to
   * Stripe. Saving a card charges nothing; the subscription is made when the
   * first channel connects (the five-minute sweep), its trial running from
   * there. Owner-only: money is the owner's (rule 11).
   */
  const billingBase = (deps.publicBaseUrl ?? '').replace(/\/+$/, '');
  app.get('/app/settings/billing', ownerPage('billing', 'settings', '/app/settings/setup', async (s, req, reply, locale) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return '';
    const facts = await withTenantTx(deps.db, bid.value, async (tx) => ({
      state: await billingState(tx), plans: await plansOnOffer(tx), plan: await ownPlan(tx), ownKey: await ownKeyState(tx),
      hold: await billingHoldReason(tx), cardFirst: await cardNeeded(tx), trialEndHolds: await billingRequiredOn(tx),
      counts: (await sql<{ people: number; assistants: number }>`
        select (select count(*)::int from people where business_id = ${bid.value}::uuid and archived_at is null) as people,
               (select count(*)::int from assistants where business_id = ${bid.value}::uuid and archived_at is null) as assistants`.execute(tx)).rows[0],
    }));
    const card = (req.query as { card?: string }).card;
    // Phase 6 — back from Stripe with a card Stripe has not confirmed yet: the page watches for it.
    const confirming = card === 'saved' && !facts.state.cardSavedAt && Boolean(deps.stripe) && facts.state.billed;
    return renderBilling({
      configured: Boolean(deps.stripe), state: facts.state, plans: plansFor(facts.plans, facts.ownKey !== null), plan: facts.plan,
      ownKey: facts.ownKey, ownKeyOffered: Boolean(deps.credentialKey), now: new Date(),
      people: facts.counts?.people ?? 0, assistants: facts.counts?.assistants ?? 0,
      returned: card === 'saved' || card === 'cancelled' ? card : null,
      hold: facts.hold, cardFirst: facts.cardFirst, trialEndHolds: facts.trialEndHolds,
    }, locale, takeFlash(req, reply), t(locale, 'nav.setup'))
      + (confirming ? liveRegion(locale, billingWatch(await billingMark(deps.db, bid.value), true)) : '');
  }));

  /** The plan, then Stripe's page to save a card — or, with one saved, only the plan. */
  // J3 (0263) — the owner's ceiling on the month's further customers: a whole number, or empty for none. No Stripe
  // call: the ceiling is Nomi's own rule, read by the turn's gate and the count's trigger.
  app.post(BILLING_CEILING_ACTION, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'billing', '/app/settings/billing');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return flashTo(reply, '/app/settings/billing', 'billing.flash.notBilled');
    const raw = String((req.body as { ceiling?: unknown } | undefined)?.ceiling ?? '').trim();
    if (raw !== '' && !/^[0-9]{1,7}$/.test(raw)) return flashTo(reply, '/app/settings/billing', 'j3.flash.ceilingBad');
    const ceiling = raw === '' ? null : Number(raw);
    if (ceiling !== null && ceiling > 1_000_000) return flashTo(reply, '/app/settings/billing', 'j3.flash.ceilingBad');
    const ok = await withTenantTx(deps.db, bid.value, (tx) => setExtraCeiling(tx, ceiling, `owner:${personOf(s).id}`)).catch(() => null);
    if (ok === null) return flashTo(reply, '/app/settings/billing', 'billing.flash.failed');
    return flashTo(reply, '/app/settings/billing', ok ? 'j3.flash.ceilingSaved' : 'billing.flash.notBilled');
  });

  /**
   * Rule 192 (0285) — the workspace's own OpenAI or Anthropic key: its shape checked, then one tiny question asked of
   * the company with it, and only a key that answered is sealed and saved. The key is never logged, never put back in
   * the page, never in a flash. Owner-only, as Billing is.
   */
  app.post(OWN_KEY_ACTION, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'billing', '/app/settings/billing');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const back = '/app/settings/billing#own-key';
    if (!bid.ok || !deps.credentialKey) return flashTo(reply, back, 'ownKey.flash.unavailable');
    const body = (req.body as { provider?: unknown; key?: unknown } | undefined) ?? {};
    const provider = body.provider;
    const key = String(body.key ?? '').trim();
    if (!isOwnProvider(provider) || !keyShapeOk(provider, key)) return flashTo(reply, back, 'ownKey.flash.shape');
    const tried = await (deps.ownKeyTry ?? tryOwnKey)(provider, key);
    if (!tried.ok) return flashTo(reply, back, `ownKey.flash.${tried.why}`);
    const sealed = encryptSecret(key, deps.credentialKey);
    const saved = await withTenantTx(deps.db, bid.value, async (tx) => {
      await saveOwnKey(tx, { businessId: bid.value, provider, sealed, last4: lastFour(key), by: `owner:${personOf(s).id}` });
      return (await ownPlan(tx))?.ownKey === true;
    }).then((ownKeyPlan) => ({ ownKeyPlan }), () => null);
    if (!saved) return flashTo(reply, back, 'billing.flash.failed');
    deps.ownKeys?.put(bid.value, { provider, key, failingSince: null, ownKeyPlan: saved.ownKeyPlan });
    return flashTo(reply, back, 'ownKey.flash.saved');
  });

  /** Rule 192 — back to Nomi's own account. Refused while the plan is the one sold for an own key. */
  app.post(OWN_KEY_REMOVE_ACTION, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'billing', '/app/settings/billing');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const back = '/app/settings/billing#own-key';
    if (!bid.ok) return flashTo(reply, back, 'billing.flash.failed');
    const r = await withTenantTx(deps.db, bid.value, async (tx) => {
      if ((await ownPlan(tx))?.ownKey === true) return 'plan' as const;
      return (await removeOwnKey(tx, `owner:${personOf(s).id}`)) ? 'removed' as const : 'none' as const;
    }).catch(() => null);
    if (r === null) return flashTo(reply, back, 'billing.flash.failed');
    if (r === 'plan') return flashTo(reply, back, 'ownKey.flash.planNeedsKey');
    deps.ownKeys?.put(bid.value, null);
    return flashTo(reply, back, 'ownKey.flash.removed');
  });

  app.post('/app/settings/billing/card', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'billing', '/app/settings/billing');
    if (!s) return reply;
    const stripe = deps.stripe;
    const bid = parseBusinessId(s.businessId);
    if (!stripe || !bid.ok) return flashTo(reply, '/app/settings/billing', 'billing.flash.notConfigured');
    const plan = String((req.body as { plan?: unknown } | undefined)?.plan ?? '').slice(0, 40);
    const r = await withTenantTx(deps.db, bid.value, async (tx) => {
      const chosen = await chooseBilling(tx, plan);
      if (chosen !== 'chosen') return { chosen } as const;
      const row = (await sql<{ customer: string | null; card: Date | null; name: string }>`
        select w.stripe_customer_id as customer, w.card_saved_at as card, b.name
          from workspace_billing w join businesses b on b.id = w.business_id where w.business_id = ${bid.value}::uuid`.execute(tx)).rows[0];
      return { chosen, customer: row?.customer ?? null, card: row?.card ?? null, name: row?.name ?? '', email: await ownerLoginEmail(tx, bid.value) } as const;
    }).catch(() => null);
    if (!r) return flashTo(reply, '/app/settings/billing', 'billing.flash.failed');
    if (r.chosen !== 'chosen') return flashTo(reply, '/app/settings/billing', r.chosen === 'no_plan' ? 'billing.flash.noPlan' : 'billing.flash.notBilled');
    if (r.card) return flashTo(reply, '/app/settings/billing', 'billing.flash.plan');
    let customer = r.customer;
    if (!customer) {
      const made = await stripe.client.createCustomer({ businessId: bid.value, email: r.email, name: r.name });
      if (!made.ok) { req.log.warn({ reason: made.error }, 'stripe customer not made'); return flashTo(reply, '/app/settings/billing', 'billing.flash.failed'); }
      customer = made.value.id;
      await withTenantTx(deps.db, bid.value, (tx) => setStripeCustomer(tx, customer!));
    }
    const session = await stripe.client.setupCheckout({
      customerId: customer, businessId: bid.value, locale: localeOf(req),
      successUrl: `${billingBase}/app/settings/billing?card=saved`, cancelUrl: `${billingBase}/app/settings/billing?card=cancelled`,
    });
    if (!session.ok) { req.log.warn({ reason: session.error }, 'stripe checkout not made'); return flashTo(reply, '/app/settings/billing', 'billing.flash.failed'); }
    return reply.redirect(session.value.url);
  });

  /** Stripe's own page for the card and the invoices. */
  app.post('/app/settings/billing/portal', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'billing', '/app/settings/billing');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!deps.stripe || !bid.ok) return flashTo(reply, '/app/settings/billing', 'billing.flash.notConfigured');
    const customer = await withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ c: string | null }>`
      select stripe_customer_id as c from workspace_billing where business_id = ${bid.value}::uuid`.execute(tx)).rows[0]?.c ?? null).catch(() => null);
    if (!customer) return flashTo(reply, '/app/settings/billing', 'billing.flash.failed');
    const p = await deps.stripe.client.portal({ customerId: customer, returnUrl: `${billingBase}/app/settings/billing`, locale: localeOf(req) });
    if (!p.ok) { req.log.warn({ reason: p.error }, 'stripe portal not made'); return flashTo(reply, '/app/settings/billing', 'billing.flash.failed'); }
    return reply.redirect(p.value.url);
  });

  /**
   * Stripe's word, signed (`Stripe-Signature`, verified over the raw body; a
   * bad or old signature is 400 and changes nothing). 500 asks Stripe to send
   * it again: a step that needed Stripe failed half-way.
   */
  if (deps.stripe) {
    const stripe = deps.stripe;
    void app.register(async (scope) => {
      scope.removeContentTypeParser('application/json');
      scope.addContentTypeParser('application/json', { parseAs: 'string' }, (_r, body, done) => done(null, body));
      scope.post('/hooks/stripe', async (req, reply) => {
        const raw = typeof req.body === 'string' ? req.body : '';
        const e = verifyStripeEvent(raw, String(req.headers['stripe-signature'] ?? '') || undefined, stripe.webhookSecret, Math.floor(Date.now() / 1000));
        if (!e || 'account' in JSON.parse(raw)) return reply.code(400).send({ error: 'signature' });
        const outcome = await handleStripeEvent(deps.db, stripe.client, e).catch((err: unknown) => {
          req.log.warn({ reason: loggableMessage(err instanceof Error ? err.message : String(err)) }, 'stripe event failed');
          return 'retry' as const;
        });
        return outcome === 'retry' ? reply.code(500).send({ error: 'retry' }) : reply.code(200).send({ received: true });
      });
    });
  }
  app.get('/app/settings/personal/account', authed('settings', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    const mine = bid.ok ? await loginOfPerson(deps.db, bid.value, personOf(s).id).catch(() => null) : null;
    const flash = takeFlash(req, reply);
    const accountant = personOf(s).kind === 'accountant';
    return renderAccount({ email: mine?.email ?? null, passwordMin: PASSWORD_MIN, recovery: recoveryOn, accountant, ...await accountName(s) }, locale, flash);
  }));

  /**
   * Phase 2 · CC-12 + CC-02 — her data, out; and her data, gone.
   *
   * OWNER-ONLY as a PAGE, not only on submit (G9a's rule): the export is every
   * buyer, every message and every price in one file, and the deletion request
   * cannot be undone from inside the product. Staff are told whose decision it
   * is rather than shown a form that turns them away.
   */
  app.get('/app/settings/business/data', ownerPage('data_rights', 'settings', '/app/settings/setup',
    async (s, req, reply, locale) => {
      // Rule 104 — the workspace's Copilot history policy is a section of this page: whether the workspace allows
      // history, and the team (never what anyone kept). Read through the same narrow port; without it (or when it
      // does not answer) the policy reads off and nobody is listed, as its older page read.
      const mem = deps.advisorMemory, me = personOf(s).id;
      const history = {
        workspaceOn: mem ? await mem.state(s.businessId, me, new Date()).then((st) => st.workspaceOn).catch(() => false) : false,
        team: mem ? await mem.team(s.businessId, me).catch(() => []) : [],
      };
      return renderDataRights(
        { ...await loadDataRights(deps.db, s.businessId), contact: deps.legalContact ?? null, history,
          // 0126 — the installation's own workspace (the one the access code opens) is never closed from inside it.
          closable: s.businessId !== deps.businessId && personOf(s).id !== 'owner', outreach: outreachShown() },
        locale, takeFlash(req, reply), personOf(s));
    }));

  /**
   * Jury fix S4 (2026-12-04) — "Download everything": every file of the page in one archive, as each is downloaded
   * alone (the same loaders, the same dialect, each recorded on the business's own trail). One pass of the throttle.
   */
  app.get('/app/settings/data/everything.zip', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/setup');
    if (!s) return reply;
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) {
      return flashTo(reply, '/app/settings/data', 'data.export.flash.tooMany');
    }
    const locale = localeOf(req), now = new Date();
    const files: { name: string; data: Buffer }[] = [];
    for (const subject of EXPORT_SUBJECTS) {
      if (subject === 'contacts' && !outreachShown()) continue;
      const sheet = await loadExport(deps.db, s.businessId, subject, locale);
      await recordExport(deps.db, s.businessId, subject, sheet.rows.length, personOf(s).id);
      files.push({ name: csvFilename(downloadName(subject, locale), now), data: Buffer.from(csvFile(sheet.header, sheet.rows, show.csvDialectFor(locale)), 'utf8') });
    }
    return reply
      .type('application/zip')
      .header('content-disposition', `attachment; filename="nomi-${now.toISOString().slice(0, 10)}.zip"`)
      .header('cache-control', 'no-store')
      .send(zipWrite(files));
  });

  // A2.4 (0172) — the owner's copy of their books: every posted line, never cut off, with its receipt — what
  // closing waits for. Its own route: a generic subject stops at EXPORT_MAX_ROWS, and a statutory copy may not.
  app.get('/app/settings/data/books.csv', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/setup');
    if (!s) return reply;
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) {
      return flashTo(reply, '/app/settings/data', 'data.export.flash.tooMany');
    }
    const file = await makeBooksFile(deps.db, s.businessId, personOf(s).id, show.csvDialectFor(localeOf(req)));
    if (!file) return reply.callNotFound();
    return reply
      .type('text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${csvFilename('books', new Date())}"`)
      .header('cache-control', 'no-store')
      .send(file.csv);
  });

  /**
   * E1 (0205) — THE OWNER'S COPY OF THEIR PAPERS: every paper in one archive, with its index. The owner's alone, like
   * the books copy: it is what a closing workspace waits for. Made whole or not at all: a paper that cannot be opened
   * stops it, no receipt is written, and the page says so.
   */
  app.get('/app/settings/data/papers.zip', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/setup');
    if (!s) return reply;
    // An installation with no papers store cannot open a paper: said as a copy not made, nothing recorded.
    if (!deps.documents) return flashTo(reply, '/app/settings/data#papers', 'data.flash.papersFailed');
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) {
      return flashTo(reply, '/app/settings/data', 'data.export.flash.tooMany');
    }
    const made = await makePapersArchive(deps.db, s.businessId, personOf(s).id, deps.documents, show.csvDialectFor(localeOf(req)))
      .catch(() => 'failed' as const);
    if (made === 'failed') return flashTo(reply, '/app/settings/data#papers', 'data.flash.papersFailed');
    if (!made) return reply.callNotFound();
    return reply
      .type('application/zip')
      .header('content-disposition', `attachment; filename="papers-${new Date().toISOString().slice(0, 10)}.zip"`)
      .header('cache-control', 'no-store')
      .send(made.file);
  });
}
