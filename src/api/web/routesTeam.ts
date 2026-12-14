import type { FastifyInstance } from 'fastify';
import { withTenantTx } from '../../db/client.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import {
  seatPeople, seatFigures, seatHoldings, waitingForAnyone, seatActivity, seatCustomers, teamPeriodOf,
  saveSeatProfile, saveSeatPhoto, removeSeatPhoto, seatPhotoOf, PHOTO_MAX_BYTES, type SeatPerson,
  oldestWaitingForAnyone, waitingHeldBy,
} from '../../db/teamSeats.js';
import { takeOver, handTo } from '../../conversations/takeover.js';
import { conversationUrl } from './layout.js';
import { renderTeamPage, renderSeatPage, renderSeatProfile, seatShowOf, TEAM_PAGE, TEAM_PROFILE_PAGE } from './teamSeats.js';
import { workspaceZone } from './zone.js';
import { t } from './say.js';
import type { WebDeps, WebKit } from './app.js';
import { viewerHeldToOwn } from '../../db/whoSees.js';
import {
  EVERYONE, roomOf, otherIn, talkPeople, teamUnread, mentionsFor, markMentionsSeen, roomsFor, roomMessages, postTeamMessage,
  markRoomRead, cardChoices, cardChoice, nobodyHolds, isUnclaimed, type PostOutcome,
} from '../../db/teamTalk.js';
import { renderDesk, renderTalk, DESK_PAGE, TALK_PAGE, talkWith } from './teamTalk.js';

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
      const { byPerson, nomi, before, series, nomiSeries } = await seatFigures(tx, bid, sales, period);
      return { people, byPerson, nomi, before, series, nomiSeries, holdings: await seatHoldings(tx, bid, sales), anyone: await waitingForAnyone(tx, bid),
        ownOnly: await viewerHeldToOwn(tx) };
    });
    const me = meIn(v.people, who.id, who.isOwner)?.id ?? who.id;
    const counts = await withTenantTx(deps.db, bid, (tx) => teamUnread(tx, bid, me));
    // A teammate's figures go only to the owner and leads (the owner's pick, 2026-12-12): the rest are not even drawn.
    const own = <T,>(m: ReadonlyMap<string, T>) => (seesAll ? m : new Map([...m].filter(([id]) => id === me)));
    const figures = { byPerson: own(v.byPerson), nomi: v.nomi, before: { byPerson: own(v.before.byPerson), nomi: v.before.nomi }, series: own(v.series), nomiSeries: v.nomiSeries };
    return {
      title: t(locale, 'nav.team'),
      bodyHtml: renderTeamPage({
        people: v.people, me, seesAll, ownOnly: v.ownOnly, period, figures,
        holdings: seesAll ? v.holdings : new Map([...v.holdings].filter(([id]) => id === me)),
        waitingForAnyone: v.anyone, counts, flash: takeFlash(req, reply),
      }, locale, new Date()),
    };
  }));

  /**
   * "Take the oldest one": the customer who has waited longest for anyone on the team becomes the signed-in
   * person's, through the one take-over path (takeover.ts), and their conversation opens.
   */
  app.post(`${TEAM_PAGE}/take`, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    // From My desk, one named customer (rule 177): still handed to a person and held by nobody, or it is gone.
    const asked = (req.body as Record<string, unknown> | undefined)?.['conv'];
    const named = typeof asked === 'string' && asked !== '';
    const back = named ? DESK_PAGE : TEAM_PAGE;
    const conv = named
      ? (await withTenantTx(deps.db, bid, (tx) => isUnclaimed(tx, bid, asked)) ? asked : null)
      : await withTenantTx(deps.db, bid, (tx) => oldestWaitingForAnyone(tx, bid));
    if (!conv) return flashTo(reply, back, named ? 'desk.take.flash.gone' : 'seat.take.flash.none');
    const r = await takeOver({ db: deps.db, now: () => new Date() }, { businessId: bid, conversationId: conv, actor: personOf(s).id });
    return r.outcome === 'taken_over' ? flashTo(reply, conversationUrl(conv), 'seat.take.flash.taken') : flashTo(reply, back, 'seat.take.flash.failed');
  });

  /**
   * "Hand them to …": the customers waiting on someone who is not here go to someone who is, one hand-over each
   * (`handTo`, the Inbox's own), so each says who handed it on. The owner and team leads only.
   */
  app.post(`${TEAM_PAGE}/move`, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!(await seesTeamNow(s))) return flashTo(reply, TEAM_PAGE, 'seat.move.flash.not_allowed');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const from = typeof body['person'] === 'string' ? body['person'] : '', to = typeof body['to'] === 'string' ? body['to'] : '';
    if (!UUID_RE.test(from) || !UUID_RE.test(to)) return flashTo(reply, TEAM_PAGE, 'seat.move.flash.failed');
    if (from === to) return flashTo(reply, TEAM_PAGE, 'seat.move.flash.none');
    const plan = await withTenantTx(deps.db, bid, async (tx) => {
      const people = await seatPeople(tx, bid);
      const a = people.find((p) => p.id === from && p.kind !== 'accountant'), b = people.find((p) => p.id === to && p.kind !== 'accountant');
      return a && b ? waitingHeldBy(tx, bid, a) : null;
    });
    if (!plan) return flashTo(reply, TEAM_PAGE, 'seat.move.flash.failed');
    if (plan.length === 0) return flashTo(reply, TEAM_PAGE, 'seat.move.flash.none');
    for (const conv of plan) {
      await handTo({ db: deps.db, now: () => new Date() }, { businessId: bid, conversationId: conv, actor: personOf(s).id, toPersonId: to });
    }
    return flashTo(reply, TEAM_PAGE, 'seat.move.flash.done');
  });

  /** The signed-in person's own seat, or none (a sign-in with no row of its own on the sales side). */
  const mine = async (s: NonNullable<ReturnType<typeof sessionOf>>, bid: NonNullable<ReturnType<typeof bidOf>>) => {
    const who = personOf(s);
    const people = await withTenantTx(deps.db, bid, (tx) => seatPeople(tx, bid));
    const me = meIn(people, who.id, who.isOwner);
    return { people, me: me && me.kind !== 'accountant' ? me : undefined };
  };

  // Rule 177 — My desk: what waits on me, what waits on nobody, who named me (seen once shown), my week, who is here.
  const deskPage = authed('team', async (s, req, locale, reply) => {
    const bid = bidOf(s); if (!bid) return '';
    const { people, me } = await mine(s, bid);
    const self = me!;
    const v = await withTenantTx(deps.db, bid, async (tx) => {
      const figs = await seatFigures(tx, bid, [self], 'week');
      const mentions = await mentionsFor(tx, bid, self.id);
      await markMentionsSeen(tx, bid, self.id, mentions.map((m) => m.id));
      return {
        waiting: (await seatCustomers(tx, bid, self)).filter((c) => c.waiting), nobody: await nobodyHolds(tx, bid), mentions,
        figures: figs.byPerson.get(self.id) ?? null, before: figs.before.byPerson.get(self.id) ?? null,
        counts: await teamUnread(tx, bid, self.id),
      };
    });
    return {
      title: t(locale, 'desk.title'),
      bodyHtml: renderDesk({ me: self, people, ...v, period: 'week', flash: takeFlash(req, reply) }, locale, new Date()),
    };
  });
  app.get(DESK_PAGE, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    return (await mine(s, bid)).me ? deskPage(req, reply) : reply.redirect(TEAM_PAGE);
  });

  // Rule 178 — team messages: Everyone, or two people alone; read as soon as shown.
  const talkPage = authed('team', async (s, req, locale, reply) => {
    const bid = bidOf(s); if (!bid) return '';
    const { people, me } = await mine(s, bid);
    const self = me!;
    const q = (req.query ?? {}) as Record<string, unknown>;
    const withId = typeof q['with'] === 'string' ? q['with'].toLowerCase() : '';
    const card = typeof q['card'] === 'string' && UUID_RE.test(q['card']) ? q['card'] : null;
    const v = await withTenantTx(deps.db, bid, async (tx) => {
      const talk = await talkPeople(tx, bid);
      const room = withId && withId !== self.id && talk.some((p) => p.id === withId) ? roomOf(self.id, withId) : EVERYONE;
      const messages = await roomMessages(tx, bid, room);
      // Read up to the newest message shown, as Inbox reads a conversation from its latest message.
      if (messages.length) await markRoomRead(tx, bid, self.id, room, messages[messages.length - 1]!.at);
      // "Send to the team" names a customer that may be older than the latest choices: it is offered first.
      const recent = await cardChoices(tx, bid);
      const asked = card && !recent.some((c) => c.conv === card) ? await cardChoice(tx, bid, card) : null;
      return { room, messages, rooms: await roomsFor(tx, bid, self.id), choices: asked ? [asked, ...recent] : recent, counts: await teamUnread(tx, bid, self.id) };
    });
    return {
      title: t(locale, 'talk.title'),
      bodyHtml: renderTalk({ me: self, people, ...v, card, flash: takeFlash(req, reply) }, locale, new Date()),
    };
  });
  app.get(TALK_PAGE, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    return (await mine(s, bid)).me ? talkPage(req, reply) : reply.redirect(TEAM_PAGE);
  });

  app.post(TALK_PAGE, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const text = (k: string) => (typeof body[k] === 'string' ? body[k] as string : '');
    const { me } = await mine(s, bid);
    if (!me) return flashTo(reply, TEAM_PAGE, 'talk.flash.no_room');
    const room = text('room') || EVERYONE;
    const other = otherIn(room, me.id);
    const back = other ? talkWith(other) : TALK_PAGE;
    const out: PostOutcome = await withTenantTx(deps.db, bid, async (tx) => (await postTeamMessage(tx, bid, {
      room, author: { id: me.id, name: me.name }, body: text('body'), conversationId: text('conv') || null,
    })).outcome);
    return flashTo(reply, out === 'no_room' ? TALK_PAGE : back, `talk.flash.${out}` as MessageKey);
  });

  // A page answers by its wrapper (`authed`), which sends what the render hands back: a redirect is decided first,
  // outside it, or the wrapper would send a second answer after it.
  const profilePage = authed('team', async (s, req, locale, reply) => {
    const bid = bidOf(s); if (!bid) return '';
    const who = personOf(s);
    const me = meIn(await withTenantTx(deps.db, bid, (tx) => seatPeople(tx, bid)), who.id, who.isOwner)!;
    return { title: t(locale, 'seat.profile.title'), bodyHtml: renderSeatProfile(me, locale, takeFlash(req, reply)) };
  });
  app.get(TEAM_PROFILE_PAGE, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const who = personOf(s);
    const me = meIn(await withTenantTx(deps.db, bid, (tx) => seatPeople(tx, bid)), who.id, who.isOwner);
    return me ? profilePage(req, reply) : reply.redirect(TEAM_PAGE);
  });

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

  const seatOf = async (bid: NonNullable<ReturnType<typeof bidOf>>, id: string) => {
    const people = UUID_RE.test(id) ? await withTenantTx(deps.db, bid, (tx) => seatPeople(tx, bid)) : [];
    return { people, person: people.find((p) => p.id === id && p.kind !== 'accountant') };
  };
  const seatPage = authed('team', async (s, req, locale, reply) => {
    const bid = bidOf(s); if (!bid) return '';
    const id = (req.params as { id: string }).id;
    const who = personOf(s);
    const period = teamPeriodOf((req.query as { period?: unknown } | undefined)?.period);
    const seesAll = await seesTeamNow(s);
    const { people, person: found } = await seatOf(bid, id);
    const person = found!;
    const me = meIn(people, who.id, who.isOwner)?.id ?? who.id;
    const full = seesAll || person.id === me;
    const got = full ? await withTenantTx(deps.db, bid, async (tx) => {
      const all = await seatFigures(tx, bid, [person], period);
      return {
        figures: all.byPerson.get(person.id) ?? null, before: all.before.byPerson.get(person.id) ?? null,
        series: all.series.get(person.id) ?? null, unit: all.unit, steps: all.steps,
        holding: (await seatHoldings(tx, bid, [person])).get(person.id) ?? null,
        acts: await seatActivity(tx, bid, person, workspaceZone()),
        customers: await seatCustomers(tx, bid, person),
      };
    }) : { figures: null, before: null, series: null, unit: 'day' as const, steps: [], holding: null, acts: [], customers: [] };
    const showing = seatShowOf((req.query as { show?: unknown } | undefined)?.show);
    return {
      title: person.name,
      bodyHtml: renderSeatPage({ person, me, full, period, ...got, show: showing, flash: takeFlash(req, reply) }, locale, new Date()),
    };
  });
  app.get('/app/team/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const { person } = await seatOf(bid, (req.params as { id: string }).id);
    return person ? seatPage(req, reply) : reply.redirect(TEAM_PAGE);
  });
}
