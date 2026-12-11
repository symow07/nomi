import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { customerArea } from './customers.js';
import {
  type ContactsFlash, addContactFrom, archiveContactById, attestConsent,
  loadContacts, reachOf, renderContacts, contactsShowOf, renderSuppressConfirm, renderWriteFirst, suppressIdentity,
} from './contacts.js';
import { writeFirst } from '../../outbound/writeFirst.js';
import {
  addProspect,
  enrichmentsFor,
  keyStatus,
  lookUpCompany,
  removeKey,
  saveKey,
  searchProspects,
} from '../../prospects/service.js';
import { failureKey, filterFromQuery, renderProspects } from './prospects.js';
import { enroll } from '../../outbound/sequences.js';
import {
  type SequenceFlash, addStepFrom, approveSequenceFrom, archiveSequenceById, createSequenceFrom,
  confirmFollowUpById, loadSequenceDetail, loadSequenceList, renderSequenceDetail, renderSequenceList, stopEnrollmentById,
  updateStepFrom,
} from './sequences.js';
import {
  loadSamples,
  renderSampleRequests,
  saveTerms,
  SELLING_PAGE,
} from './settings.js';
import { parseBusinessId } from '../../core/types/ids.js';
import {
  conversationUrl,
} from './layout.js';
import { saidFlash } from './flash.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t } from './say.js';
import {
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerOutreachRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    authed,
    customerTool,
    flashTo,
    keptFrom,
    localeOf,
    messagingEnabled,
    movedPage,
    ownerOnly,
    page,
    personOf,
    prospectDeps,
    sellingBody,
    sentBack,
    sessionOf,
    takeFlash,
  } = kit;

    app.get('/app/customers/outreach', customerTool('nav.contacts', async (sess, req, locale, reply) => {
    const view = await loadContacts(deps.db, sess.businessId, deps.templateState ?? 'none');
    const bid = parseBusinessId(sess.businessId);
    const pd = prospectDeps();
    const [companies, status] = bid.ok ? await Promise.all([
      enrichmentsFor(pd, bid.value, view.contacts.filter((c) => c.channel === 'email').map((c) => c.identity)),
      keyStatus(pd, bid.value),
    ]) : [new Map(), { kind: 'none' } as const];
    // Phase 9 (V1-544) — the search and the page, from the address.
    const q = req.query as { q?: unknown; page?: unknown; show?: unknown };
    return renderContacts({
      ...view, companies, show: contactsShowOf(q.show),
      canLookUp: status.kind === 'stored' && status.readable && deps.prospectSourceFor !== undefined,
      query: typeof q.q === 'string' ? q.q : '', page: typeof q.page === 'string' && /^\d{1,4}$/.test(q.page) ? Number(q.page) : 1,
    }, locale, takeFlash(req, reply));
  }));

  app.post('/app/contacts/lookup', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return contactsBack(reply, 'failed');
    const r = await lookUpCompany(prospectDeps(), {
      businessId: bid.value, by: personOf(s).name,
      address: String((req.body as { identity?: unknown } | undefined)?.identity ?? ''),
    });
    return flashTo(reply, '/app/contacts',
      r === 'found' || r === 'not_found' || r === 'reused' || r === 'personal' || r === 'not_an_email'
        ? `contacts.lookup.flash.${r}` as MessageKey
        : failureKey(r));
  });

  app.get('/app/customers/outreach/find', customerTool('nav.prospects', async (sess, req, locale, reply) => {
    const bid = parseBusinessId(sess.businessId);
    if (!bid.ok) return '';
    const pd = prospectDeps();
    const status = await keyStatus(pd, bid.value);
    const filter = filterFromQuery(req.query as Record<string, unknown>);
    const outcome = filter && status.kind === 'stored' && status.readable
      ? await searchProspects(pd, { businessId: bid.value, filter }) : null;
    return renderProspects({ status, filter, outcome }, locale, takeFlash(req, reply), personOf(sess));
  }));

  const prospectsBack = (reply: FastifyReply, key: string, back = '') =>
    flashTo(reply, `/app/prospects${/^\?[A-Za-z0-9%&=._+-]*$/.test(back) ? back : ''}`, key as MessageKey);

  app.post('/app/prospects/key', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'outreach', '/app/prospects'); if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return prospectsBack(reply, 'prospects.flash.failed');
    const r = await saveKey(prospectDeps(), {
      businessId: bid.value, by: personOf(s).name,
      apiKey: String((req.body as { apiKey?: unknown } | undefined)?.apiKey ?? ''),
    });
    return prospectsBack(reply, r === 'saved' ? 'prospects.flash.saved'
      : r === 'invalid' ? 'prospects.flash.invalid' : 'prospects.noSource.no_key_store');
  });

  app.post('/app/prospects/key/remove', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'outreach', '/app/prospects'); if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return prospectsBack(reply, 'prospects.flash.failed');
    const done = await removeKey(prospectDeps(), { businessId: bid.value, by: personOf(s).name });
    return prospectsBack(reply, done ? 'prospects.flash.removed' : 'prospects.flash.failed');
  });

  app.post('/app/prospects/add', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).trim() : '');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !str('sourceId') || !str('name')) return prospectsBack(reply, 'prospects.flash.failed');
    const r = await addProspect(prospectDeps(), {
      businessId: bid.value, by: personOf(s).name, sourceId: str('sourceId').slice(0, 64),
      name: str('name'), title: str('title') || null, organization: str('organization') || null,
    });
    const back = str('back');
    if (r === 'added' || r === 'exists' || r === 'not_found') {
      return prospectsBack(reply, `prospects.flash.${r}`, back);
    }
    return prospectsBack(reply, failureKey(r), back);
  });

  const contactsBack = (reply: FastifyReply, r: ContactsFlash) =>
    flashTo(reply, '/app/contacts', `contacts.flash.${r}` as MessageKey);

  app.post('/app/contacts', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    return contactsBack(reply, await addContactFrom(deps.db, s.businessId, {
      channel: b['channel'], identity: b['identity'], name: b['name'], company: b['company'],
      by: personOf(s).name,
    }));
  });

  app.post('/app/contacts/consent', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    return contactsBack(reply, await attestConsent(deps.db, s.businessId, {
      channel: b['channel'], identity: b['identity'], note: b['note'], by: personOf(s).name,
    }));
  });

  // Permanent, so it takes two presses. The row links here; this page posts.
  app.get('/app/customers/outreach/suppress', customerTool('nav.contacts', async (sess, req, locale, reply) => {
    const q = req.query as { channel?: string; identity?: string };
    const found = (await loadContacts(deps.db, sess.businessId)).contacts
      .find((c) => c.channel === q.channel && c.identity === q.identity);
    // Phase 9 (V1-556) — an address that names nobody on the list says so.
    if (!found) return renderContacts(await loadContacts(deps.db, sess.businessId, deps.templateState ?? 'none'), locale, saidFlash(locale, 'contacts.said.notOnList'));
    return renderSuppressConfirm(found, locale);
  }));

  app.post('/app/contacts/suppress', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    return contactsBack(reply, await suppressIdentity(deps.db, s.businessId, {
      channel: b['channel'], identity: b['identity'], reason: b['reason'], detail: b['detail'],
    }));
  });

  /**
   * C4.a — she writes to someone who has not written to her.
   *
   * The page opens only for a buyer the gate has just said yes to — the same
   * `reachOf` the row's button was drawn from — so it never offers a send it
   * already knows will be refused. Anyone else lands back on the list, where his
   * row already says why.
   *
   * NOT owner-only, for M38's reason: the person who took the card is the person
   * who knows him, and the message carries the name of whoever sends it. What
   * IS owner-only is the switch that lets anyone write first at all.
   */
  app.get('/app/customers/outreach/write', customerTool('nav.contacts', async (sess, req, locale, reply) => {
    const q = req.query as { channel?: string; identity?: string };
    const view = await loadContacts(deps.db, sess.businessId, deps.templateState ?? 'none');
    const found = view.contacts.find((c) => c.channel === q.channel && c.identity === q.identity);
    // Phase 9 (V1-554) — nobody by that address, or someone a first message
    // cannot reach from here (it goes by e-mail only): said, not a silent list.
    if (!found) return renderContacts(view, locale, saidFlash(locale, 'contacts.said.notOnList'));
    if (found.channel !== 'email') return renderContacts(view, locale, saidFlash(locale, 'contacts.said.emailOnly'));
    // Deployment mode has no outbound worker at all (src/main.ts): a row queued
    // here would sit until messaging is switched on and then leave, days after
    // she wrote it. Said now, before she types, rather than after.
    if (!messagingEnabled) return renderContacts(view, locale, saidFlash(locale, 'contacts.flash.notLive'));
    const reach = reachOf(view, found);
    if (!reach.ok) {
      return renderContacts(view, locale, saidFlash(locale, `refused.why.${reach.error}` as MessageKey));
    }
    return renderWriteFirst(found, locale);
  }));

  app.post('/app/contacts/write', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string): string => (typeof b[k] === 'string' ? b[k] as string : '');
    if (!bid.ok || b['channel'] !== 'email') return contactsBack(reply, 'failed');
    if (!messagingEnabled) {
      return flashTo(reply, '/app/contacts', 'contacts.flash.notLive');
    }

    const found = (await loadContacts(deps.db, s.businessId)).contacts
      .find((c) => c.channel === 'email' && c.identity === str('identity').trim().toLowerCase());
    const r = await writeFirst(
      {
        db: deps.db, now: () => new Date(),
        kickDrive: deps.kickDrive ?? (async () => {}),
        templateState: deps.templateState ?? 'none',
      },
      {
        businessId: bid.value, channel: 'email', identity: str('identity'),
        subject: str('subject').slice(0, 200), body: str('body').slice(0, 5000),
        actor: personOf(s).id, displayName: found?.displayName ?? null,
      },
    );

    if (r.outcome === 'queued' && r.conversationId) {
      return flashTo(reply, conversationUrl(r.conversationId), 'contacts.flash.queued');
    }
    // Her words come back to her when the fault is in the form, not in him.
    if (r.outcome === 'empty' && found) {
      return reply.type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'nav.contacts'), active: 'contacts',
        bodyHtml: renderWriteFirst(found, locale, {
          draft: { subject: str('subject'), body: str('body') },
          flash: saidFlash(locale, 'contacts.flash.empty'),
        }),
      }));
    }
    return flashTo(reply, '/app/contacts',
      r.outcome === 'empty' || r.outcome === 'no_channel'
        || r.outcome === 'missing' || r.outcome === 'not_an_email' || r.outcome === 'not_a_phone'
        ? `contacts.flash.${r.outcome}` as MessageKey
        // The outreach gate's own refusal, in the words his row already uses.
        : `refused.why.${r.outcome}` as MessageKey);
  });

  /**
   * C4.b — a first e-mail and its follow-ups. See `./sequences.ts` for who may
   * do what: writing, adding someone and stopping are anyone's, with the name
   * recorded; approving and taking out of use are hers.
   */
  const seqBack = (reply: FastifyReply, id: string | null, f: SequenceFlash) =>
    flashTo(reply, `/app/sequences${id ? `/${encodeURIComponent(id)}` : ''}`, `seq.flash.${f}` as MessageKey);
  const seqId = (req: FastifyRequest) => (req.params as { id: string }).id;
  const sequenceDeps = () => ({
    db: deps.db, now: () => new Date(), templateState: deps.templateState ?? 'none',
    kickDrive: deps.kickDrive ?? (async () => {}),
    // Enrolling sends nothing; the sweep in src/main.ts is what decides this.
    repliesObservable: false,
  });

  app.get('/app/customers/outreach/sequences', customerTool('nav.sequences', async (sess, req, locale, reply) => {
    // Phase 9 (V1-564) — who could be added today: the SAME `reachOf` the contacts page and the enrol list use.
    const view = await loadContacts(deps.db, sess.businessId, deps.templateState ?? 'none');
    const ready = view.contacts.filter((c) => c.channel === 'email' && reachOf(view, c).ok).length;
    return renderSequenceList(await loadSequenceList(deps.db, sess.businessId), locale, takeFlash(req, reply), { ready });
  }));

  app.post('/app/sequences', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const r = await createSequenceFrom(deps.db, s.businessId, {
      name: (req.body as { name?: unknown } | undefined)?.name, by: personOf(s).name,
    });
    return seqBack(reply, r.id, r.flash);
  });

  app.get('/app/customers/outreach/sequences/:id', customerTool('nav.sequences', async (sess, req, locale, reply) => {
    const d = await loadSequenceDetail(deps.db, sess.businessId, seqId(req));
    if (!d) return renderSequenceList(await loadSequenceList(deps.db, sess.businessId), locale, null);
    // Who could be added right now: the SAME `reachOf` her contact list draws
    // its "write to them" button from, so the two pages cannot offer different
    // people. Only computed where adding is possible.
    const view = d.state === 'approved'
      ? await loadContacts(deps.db, sess.businessId, deps.templateState ?? 'none') : null;
    const eligible = view ? view.contacts.filter((c) => c.channel === 'email' && reachOf(view, c).ok) : [];
    return renderSequenceDetail(d, locale, takeFlash(req, reply), {
      viewer: personOf(sess), eligible, messagingEnabled,
    });
  }));

  app.post('/app/sequences/:id/steps', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const f = await addStepFrom(deps.db, s.businessId, seqId(req), (req.body ?? {}) as Record<string, unknown>);
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/sequences/:id/steps/:position', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const position = Number((req.params as { position: string }).position);
    const f = await updateStepFrom(deps.db, s.businessId, seqId(req), position, (req.body ?? {}) as Record<string, unknown>);
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/sequences/:id/approve', async (req, reply) => {
    const back = `/app/sequences/${encodeURIComponent(seqId(req))}`;
    const s = await ownerOnly(req, reply, 'outreach', back); if (!s) return reply;
    const f = await approveSequenceFrom(deps.db, s.businessId, seqId(req), {
      fingerprint: (req.body as { fingerprint?: unknown } | undefined)?.fingerprint, by: personOf(s).name,
    });
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/sequences/:id/archive', async (req, reply) => {
    const back = `/app/sequences/${encodeURIComponent(seqId(req))}`;
    const s = await ownerOnly(req, reply, 'outreach', back); if (!s) return reply;
    const f = await archiveSequenceById(deps.db, s.businessId, seqId(req));
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/sequences/:id/enroll', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return seqBack(reply, seqId(req), 'failed');
    // Same reason as the write page: no outbound worker, no follow-ups.
    if (!messagingEnabled) return seqBack(reply, seqId(req), 'notLive');
    const r = await enroll(sequenceDeps(), {
      businessId: bid.value, sequenceId: seqId(req), by: personOf(s).name,
      identity: String((req.body as { identity?: unknown } | undefined)?.identity ?? ''),
    });
    return flashTo(reply, `/app/sequences/${encodeURIComponent(seqId(req))}`,
      r === 'enrolled' || r === 'already' || r === 'not_approved'
        ? `seq.flash.${r === 'not_approved' ? 'notApproved' : r}` as MessageKey
        : r === 'missing' || r === 'not_an_email' || r === 'not_a_phone'
          ? `contacts.flash.${r}` as MessageKey
          : `refused.why.${r}` as MessageKey);
  });

  // 0051 — a follow-up waiting for someone who has looked in her own inbox.
  app.post('/app/sequences/:id/enrollments/:eid/confirm', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const f = await confirmFollowUpById(deps.db, s.businessId, (req.params as { eid: string }).eid,
      (req.body as { position?: unknown } | undefined)?.position, personOf(s).name);
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/sequences/:id/enrollments/:eid/stop', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const f = await stopEnrollmentById(deps.db, s.businessId, (req.params as { eid: string }).eid);
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/contacts/:id/archive', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    return contactsBack(reply,
      await archiveContactById(deps.db, s.businessId, (req.params as { id: string }).id));
  });

  // G6 — her terms on a proforma. Owner-only under the price-rules decision:
  // staff negotiate inside her commercial terms, they do not set them.
  // Rule 104 — the terms are a section of How you sell: the older page's address opens it there.
  app.get('/app/settings/business/terms', movedPage(`${SELLING_PAGE}#terms`));

  app.post('/app/settings/terms', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', '/app/settings/terms');
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const r = await saveTerms(deps.db, s.businessId, {
      payment: b['payment'] ?? null, incoterm: b['incoterm'] ?? null,
      actor: personOf(s).id, now: new Date(),
    });
    const kept = keptFrom(locale, `terms.flash.${r.code}`, b);
    if (kept) return sentBack(req, reply, 'settings', await sellingBody(s, locale, null, kept));
    return flashTo(reply, `${SELLING_PAGE}#terms`, `terms.flash.${r.code}` as MessageKey);
  });

  // M45 — samples. Her two facts, and the buyers waiting on them.
  // Rule 104 — the sample policy is a section of How you sell: the older page's address opens it there.
  app.get('/app/settings/business/samples', movedPage(`${SELLING_PAGE}#samples`));
  app.get('/app/customers/samples', authed('customers', async (sess, req, locale, reply) =>
    customerArea(renderSampleRequests(await loadSamples(deps.db, sess.businessId), locale, takeFlash(req, reply), new Date()), locale, 'samples')));
}
