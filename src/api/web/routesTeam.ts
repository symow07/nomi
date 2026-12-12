import type { FastifyInstance } from 'fastify';
import { withTenantTx } from '../../db/client.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import {
  seatPeople, seatFigures, seatHoldings, waitingForAnyone, seatActivity, seatCustomers, teamPeriodOf,
  saveSeatProfile, saveSeatPhoto, removeSeatPhoto, seatPhotoOf, PHOTO_MAX_BYTES, type SeatPerson,
} from '../../db/teamSeats.js';
import { renderTeamPage, renderSeatPage, renderSeatProfile, TEAM_PAGE, TEAM_PROFILE_PAGE } from './teamSeats.js';
import { workspaceZone } from './zone.js';
import { t } from './say.js';
import type { WebDeps, WebKit } from './app.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Rule 172 — Team and each person's seat (teamSeats.ts). Anyone on the sales side opens Team; an accountant is kept to
 * the books by the shell's guard (`ACCOUNTANT_ALSO` does not list these). The owner and a team lead see every
 * person's figures; anyone else sees their own, and of a teammate the profile only. Everyone writes their own
 * profile, and only their own.
 */
export function registerTeamRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const { authed, bidOf, flashTo, personOf, seesTeamNow, sessionOf, takeFlash } = kit;
  /** The signed-in person's own row: their id, or for a sign-in that predates people rows, the owner's. */
  const meIn = (people: readonly SeatPerson[], id: string, isOwner: boolean): SeatPerson | undefined =>
    people.find((p) => p.id === id) ?? (isOwner ? people.find((p) => p.isOwner) : undefined);

  app.get(TEAM_PAGE, authed('team', async (s, req, locale, reply) => {
    const bid = bidOf(s); if (!bid) return '';
    const period = teamPeriodOf((req.query as { period?: unknown } | undefined)?.period);
    const seesAll = await seesTeamNow(s);
    const who = personOf(s);
    const v = await withTenantTx(deps.db, bid, async (tx) => {
      const people = await seatPeople(tx, bid);
      const sales = people.filter((p) => p.kind !== 'accountant');
      const { byPerson, nomi } = await seatFigures(tx, bid, sales, period);
      return { people, byPerson, nomi, holdings: await seatHoldings(tx, bid, sales), anyone: await waitingForAnyone(tx, bid) };
    });
    const me = meIn(v.people, who.id, who.isOwner)?.id ?? who.id;
    // A teammate's figures go only to the owner and leads (the owner's pick, 2026-12-12): the rest are not even drawn.
    const figures = seesAll ? v.byPerson : new Map([...v.byPerson].filter(([id]) => id === me));
    return {
      title: t(locale, 'nav.team'),
      bodyHtml: renderTeamPage({
        people: v.people, me, seesAll, period, figures, nomi: v.nomi,
        holdings: seesAll ? v.holdings : new Map([...v.holdings].filter(([id]) => id === me)),
        waitingForAnyone: v.anyone, flash: takeFlash(req, reply),
      }, locale, new Date()),
    };
  }));

  app.get(TEAM_PROFILE_PAGE, authed('team', async (s, req, locale, reply) => {
    const bid = bidOf(s); if (!bid) return '';
    const who = personOf(s);
    const me = meIn(await withTenantTx(deps.db, bid, (tx) => seatPeople(tx, bid)), who.id, who.isOwner);
    if (!me) { void reply.redirect(TEAM_PAGE); return ''; }
    return { title: t(locale, 'seat.profile.title'), bodyHtml: renderSeatProfile(me, locale, takeFlash(req, reply)) };
  }));

  app.post(TEAM_PROFILE_PAGE, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const who = personOf(s);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const text = (k: string) => (typeof body[k] === 'string' ? body[k] as string : '');
    const out = await withTenantTx(deps.db, bid, async (tx) => {
      const me = meIn(await seatPeople(tx, bid), who.id, who.isOwner);
      return me ? saveSeatProfile(tx, bid, me.id, { title: text('title'), languages: text('languages') }) : 'failed' as const;
    });
    return flashTo(reply, TEAM_PROFILE_PAGE, `seat.flash.${out}` as MessageKey);
  });

  app.post(`${TEAM_PROFILE_PAGE}/photo`, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const who = personOf(s);
    let bytes: Buffer | null = null;
    try {
      for await (const part of req.parts({ limits: { files: 1, parts: 2, fileSize: PHOTO_MAX_BYTES + 1 } })) {
        if (part.type === 'file') { const got = await part.toBuffer(); if (part.fieldname === 'photo') bytes = got; }
      }
    } catch (err) {
      const code = (err as { code?: unknown } | null)?.code;
      return flashTo(reply, TEAM_PROFILE_PAGE, code === 'FST_REQ_FILE_TOO_LARGE' ? 'seat.photo.flash.too_large' : 'seat.photo.flash.failed');
    }
    if (!bytes || bytes.length === 0) return flashTo(reply, TEAM_PROFILE_PAGE, 'seat.photo.flash.empty');
    const file = bytes;
    const out = await withTenantTx(deps.db, bid, async (tx) => {
      const me = meIn(await seatPeople(tx, bid), who.id, who.isOwner);
      return me ? saveSeatPhoto(tx, bid, me.id, new Uint8Array(file)) : 'failed' as const;
    });
    return flashTo(reply, TEAM_PROFILE_PAGE, `seat.photo.flash.${out}` as MessageKey);
  });

  app.post(`${TEAM_PROFILE_PAGE}/photo/remove`, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const who = personOf(s);
    await withTenantTx(deps.db, bid, async (tx) => {
      const me = meIn(await seatPeople(tx, bid), who.id, who.isOwner);
      if (me) await removeSeatPhoto(tx, bid, me.id);
    });
    // Taking off a photo that is already off leaves the profile as asked: said the same way.
    return flashTo(reply, TEAM_PROFILE_PAGE, 'seat.photo.flash.removed');
  });

  app.get('/app/team/:id/photo', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!UUID_RE.test(id)) return reply.callNotFound();
    const photo = await withTenantTx(deps.db, bid, (tx) => seatPhotoOf(tx, bid, id));
    if (!photo) return reply.callNotFound();
    // The address carries when it changed (?v=…): a new photo is a new address, so this one may be kept a long time.
    return reply.type(photo.type).header('cache-control', 'private, max-age=31536000, immutable').header('x-content-type-options', 'nosniff').send(photo.bytes);
  });

  app.get('/app/team/:id', authed('team', async (s, req, locale, reply) => {
    const bid = bidOf(s); if (!bid) return '';
    const id = (req.params as { id: string }).id;
    const who = personOf(s);
    const period = teamPeriodOf((req.query as { period?: unknown } | undefined)?.period);
    const seesAll = await seesTeamNow(s);
    const people = UUID_RE.test(id) ? await withTenantTx(deps.db, bid, (tx) => seatPeople(tx, bid)) : [];
    const person = people.find((p) => p.id === id && p.kind !== 'accountant');
    if (!person) { void reply.redirect(TEAM_PAGE); return ''; }
    const me = meIn(people, who.id, who.isOwner)?.id ?? who.id;
    const full = seesAll || person.id === me;
    const got = full ? await withTenantTx(deps.db, bid, async (tx) => ({
      figures: (await seatFigures(tx, bid, [person], period)).byPerson.get(person.id) ?? null,
      holding: (await seatHoldings(tx, bid, [person])).get(person.id) ?? null,
      acts: await seatActivity(tx, bid, person, workspaceZone()),
      customers: await seatCustomers(tx, bid, person),
    })) : { figures: null, holding: null, acts: [], customers: [] };
    return {
      title: person.name,
      bodyHtml: renderSeatPage({ person, me, full, period, ...got, flash: takeFlash(req, reply) }, locale, new Date()),
    };
  }));
}
