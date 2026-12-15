import { sql } from 'kysely';
import { withTenantTx, type Db, type Tx } from '../db/client.js';
import type { BusinessId } from '../core/types/ids.js';
import type { AdvisorModel, TeamGroupModel } from '../llm/ports.js';
import { asWorkspace } from '../llm/ownKey.js';
import type { Spent } from '../db/usage.js';
import { answerFollowUp, LANGUAGE } from '../advisor/answer.js';
import { checkPhrasing } from '../advisor/check.js';
import { t } from '../api/web/say.js';
import type { Locale } from '../core/owner/i18n/locale.js';
import { dayKey, formatDayLong, formatTime, formatWeekday } from '../core/owner/i18n/format.js';
import { readEntry, addEntry } from '../db/calendarEntries.js';
import { keepUnsentReply } from '../db/ownerWords.js';
import { mainAssistantName } from '../db/assistants.js';
import { zoneOf } from '../db/zone.js';
import {
  routeGroup, linkGroup, meetMember, presence, useMemberCode, liveGroup, startSession, openSession, keepLine, sessionLines,
  closeSession, sessionsDue, proposeWrite, waitingWrite, decideWrite, remindersDue, markReminded, workspacesDue, groupEvent,
  type Member, type WritePayload, type Write,
} from '../db/teamGroups.js';
import { intentOf, localeOfMember, type Intent } from './intent.js';
import { entriesFor, levelNow } from './access.js';
import type { GroupApi } from './telegramApi.js';
import type { GroupMessage, GroupPress, GroupUpdate } from './telegramGroup.js';

/**
 * Block G (0255) — THE ASSISTANT IN A STAFF GROUP, one update at a time (the spec's rules, the owner's decisions of
 * 2026-11-29 and 2026-12-04):
 *
 *   1. An unlinked group gets one line (how to link it) when it tags the bot, and nothing else; a link code links it.
 *   2. Every member who writes to the bot is met once and is a guest until matched (their own code, or the owner).
 *   3. An answer comes from the advisor's catalogue only, at the group's level NOW (access.ts): public unless the owner
 *      raised the group and every one of its members is a matched team member.
 *   4. Nothing is kept outside a notes session; a session keeps its lines until stop or three hours, then its recap,
 *      checked against them, and the lines are deleted.
 *   5. A write is proposed with a yes and a no; a matched team member's yes makes it, and a trusted member's own
 *      request is made at once. A reply for a customer goes into that conversation's reply box: never sent from here.
 *   6. Every model call is asked of the day's allowance first and written on the ledger after (rules 29, 56).
 *
 * `observe` runs in the webhook and decides in one query whether anything is kept or queued; `handle` runs in the
 * worker, where the model may be asked.
 */

export type GroupPorts = {
  readonly db: Db;
  /** The advisor's read-only pool. */
  readonly advisorDb: Db;
  readonly advisorModel: AdvisorModel;
  readonly model: TeamGroupModel;
  readonly api: GroupApi;
  readonly bot: { readonly id: string; readonly username: string };
  readonly allowanceUsed: (businessId: string) => Promise<boolean>;
  readonly spent: (businessId: string, spent: Spent) => Promise<void>;
  readonly now?: () => Date;
};

/** What the webhook does with a group update: nothing, kept as a line of an open session, and/or queued for `handle`. */
export async function observeGroupUpdate(db: Db, u: GroupUpdate, queue: (u: GroupUpdate) => Promise<void>): Promise<'dropped' | 'kept' | 'queued'> {
  if (u.kind === 'press') { await queue(u); return 'queued'; }
  const route = await routeGroup(db, 'telegram', u.chatId);
  let kept = false;
  const toBot = u.addressed ? intentOf(u).kind : null;
  if (route?.sessionId && (toBot === null || toBot === 'question' || toBot === 'write')) {
    // A line said while notes are taken — a command to the bot itself (stop, recap…) is not part of the notes.
    await withTenantTx(db, route.businessId, (tx) => keepLine(tx, route.businessId, route.sessionId!, u.fromName, u.text, u.at));
    kept = true;
  }
  if (!u.addressed) return kept ? 'kept' : 'dropped';
  await queue(u);
  return 'queued';
}

const sign = async (tx: Tx, bid: BusinessId, locale: Locale, text: string): Promise<string> => {
  const name = await mainAssistantName(tx, bid);
  return `${name ?? t(locale, 'tg.unnamed')}: ${text}`;
};

/** The worker's half: one queued update. Never throws for a group's own words; a Telegram failure is not retried. */
export async function handleGroupUpdate(p: GroupPorts, u: GroupUpdate): Promise<void> {
  const now = (p.now ?? (() => new Date()))();
  const locale = localeOfMember(u.language);
  if (u.kind === 'press') return handlePress(p, u, locale, now);
  const intent = intentOf(u);
  const route = await routeGroup(p.db, 'telegram', u.chatId);
  if (!route) {
    if (intent.kind === 'link') {
      const bid = await linkGroup(p.db, u.chatId, u.chatTitle, intent.code, u.fromName, now);
      if (!bid) { await p.api.send(u.chatId, t(locale, 'tg.linkFailed'), { replyTo: u.messageId }); return; }
      const said = await withTenantTx(p.db, bid, async (tx) => {
        const r = await routeGroup(p.db, 'telegram', u.chatId);
        if (r) await meetMember(tx, bid, r.groupId, u.fromId, u.fromName);
        const business = (await sql<{ name: string }>`select name from businesses where id = ${bid}::uuid`.execute(tx)).rows[0]?.name ?? '';
        return sign(tx, bid, locale, t(locale, 'tg.linked', { business, bot: `@${p.bot.username}` }));
      });
      await p.api.send(u.chatId, said, { replyTo: u.messageId });
      return;
    }
    await p.api.send(u.chatId, t(locale, 'tg.unlinked', { command: `/link@${p.bot.username}` }), { replyTo: u.messageId });
    return;
  }
  const bid = route.businessId;
  const reply = async (text: string, o: { buttons?: { text: string; data: string }[] } = {}): Promise<number | null> => {
    const signed = await withTenantTx(p.db, bid, (tx) => sign(tx, bid, locale, text));
    return p.api.send(u.chatId, signed, { replyTo: u.messageId, ...(o.buttons ? { buttons: o.buttons } : {}) });
  };
  const member = await withTenantTx(p.db, bid, (tx) => meetMember(tx, bid, route.groupId, u.fromId, u.fromName));
  const isTeam = member.isTeam;

  switch (intent.kind) {
    case 'link': { await reply(t(locale, 'tg.alreadyLinked')); return; }
    case 'me': {
      const name = await withTenantTx(p.db, bid, (tx) => useMemberCode(tx, bid, member, intent.code, now));
      await reply(name ? t(locale, 'tg.meDone', { name }) : t(locale, 'tg.meFailed'));
      return;
    }
    case 'help': { await reply(t(locale, 'tg.help')); return; }
    case 'notes': {
      if (!isTeam) { await reply(t(locale, 'tg.guestNoNotes')); return; }
      const r = await withTenantTx(p.db, bid, async (tx) => ({ s: await startSession(tx, bid, route.groupId, member, now), zone: await zoneOf(tx, bid) }));
      await reply(t(locale, r.s.started ? 'tg.notesStarted' : 'tg.notesAlready', { time: formatTime(locale, r.s.session.endsAt, r.zone) }));
      return;
    }
    case 'stop': {
      const s = await withTenantTx(p.db, bid, (tx) => openSession(tx, route.groupId));
      if (!s) { await reply(t(locale, 'tg.notesNone', { bot: `@${p.bot.username}` })); return; }
      if (!isTeam) { await reply(t(locale, 'tg.guestNoNotes')); return; }
      const text = await recapOf(p, bid, s.id, locale, member.displayName, now, true);
      await reply(text);
      return;
    }
    case 'recap': {
      const s = await withTenantTx(p.db, bid, (tx) => openSession(tx, route.groupId));
      if (!s) { await reply(t(locale, 'tg.notesNone', { bot: `@${p.bot.username}` })); return; }
      await reply(await recapOf(p, bid, s.id, locale, member.displayName, now, false));
      return;
    }
    case 'yes': case 'no': {
      const w = await withTenantTx(p.db, bid, (tx) => waitingWrite(tx, route.groupId, null, now));
      if (!w) { await reply(t(locale, 'tg.write.none')); return; }
      if (!isTeam) { await reply(t(locale, 'tg.write.guest')); return; }
      await reply(await decide(p, bid, w, member, intent.kind === 'yes', locale, now));
      return;
    }
    case 'write': case 'question': {
      if (await p.allowanceUsed(bid).catch(() => true)) { await reply(t(locale, 'tg.allowance')); return; }
      if (intent.kind === 'write') {
        if (!isTeam) { await reply(t(locale, 'tg.guestNoWrite')); return; }
        const r = await proposeFromWords(p, bid, route.groupId, member, intent.text, locale, now);
        if (r) {
          if (r.buttons) await reply(r.text, { buttons: r.buttons }); else await reply(r.text);
          return;
        }
        // Not a write after all: answered as a question.
      }
      await reply(await answer(p, bid, route.groupId, u, member, (intent as Extract<Intent, { text: string }>).text, locale, now));
      return;
    }
  }
}

/** A question, answered from the catalogue at the group's level now. */
async function answer(p: GroupPorts, bid: BusinessId, groupId: string, u: GroupMessage, member: Member, question: string, locale: Locale, now: Date): Promise<string> {
  const g = await withTenantTx(p.db, bid, async (tx) => ({ group: await liveGroup(tx, bid, groupId), present: await presence(tx, groupId) }));
  if (!g.group) return t(locale, 'tg.unlinked', { command: `/link@${p.bot.username}` });
  const memberCount = g.group.access === 'team' ? await p.api.memberCount(u.chatId) : null;
  const level = levelNow({ access: g.group.access, memberCount, ...g.present });
  // The viewer behind "who needs you": the asker when matched, else the owner's row (only public entries are asked then).
  const viewerId = member.personId ?? (await withTenantTx(p.db, bid, async (tx) =>
    (await sql<{ id: string }>`select id::text from people where business_id = ${bid}::uuid and is_owner and archived_at is null limit 1`.execute(tx)).rows[0]?.id ?? ''));
  // Rule 192 — a job runs outside any tenant transaction: the workspace's own key is chosen by naming it here.
  const group = g.group;
  const answered = await asWorkspace(bid, () => answerFollowUp({
    db: p.advisorDb, model: p.advisorModel, businessId: bid, viewerId, locale, now,
    entries: entriesFor(level, group.money), ...(level === 'public' || !group.money ? { withoutMoney: true } : {}),
  }, question, []));
  if (answered.spent.llmCalls > 0) await p.spent(bid, answered.spent).catch(() => undefined);
  await withTenantTx(p.db, bid, (tx) => groupEvent(tx, bid, groupId, 'answered', member.displayName, { entry: answered.entry, level }));
  const a = answered.answer;
  const text = a.kind === 'fact' || a.kind === 'opinion'
    ? (a.phrased ? a.text : a.lines.join('\n'))
    : a.text;
  const label = a.kind === 'opinion' ? `${t(locale, 'advisor.opinion.label')}\n` : '';
  return `${label}${text}${a.kind === 'unknown' && level === 'public' ? `\n${t(locale, 'tg.publicNote')}` : ''}`;
}

/** Stop (end it) or recap (so far): the recap, checked against the lines; the lines themselves when it fails. */
async function recapOf(p: GroupPorts, bid: BusinessId, sessionId: string, locale: Locale, by: string, now: Date, end: boolean): Promise<string> {
  const lines = await withTenantTx(p.db, bid, (tx) => sessionLines(tx, sessionId));
  if (lines.length === 0) {
    if (end) await withTenantTx(p.db, bid, (tx) => closeSession(tx, bid, sessionId, t(locale, 'tg.recapEmpty'), false, by, now));
    return t(locale, end ? 'tg.recapEmpty' : 'tg.recapNothingYet');
  }
  let phrased: string | null = null;
  if (!(await p.allowanceUsed(bid).catch(() => true))) {
    try {
      const r = await asWorkspace(bid, () => p.model.recap({ language: LANGUAGE[locale], lines }));
      await p.spent(bid, { llmCalls: 1, inputTokens: r.usage.inputTokens, outputTokens: r.usage.outputTokens, cachedInputTokens: r.usage.cachedInputTokens ?? 0 }).catch(() => undefined);
      // Held to the lines as the advisor's answers are held to their facts: no figure, name or date that was not said.
      const speakers = [...new Set(lines.map((l) => l.slice(0, l.indexOf(':'))))];
      if (r.text && checkPhrasing(r.text, { facts: lines, names: speakers, known: speakers, must: [], locale }).ok) phrased = r.text;
    } catch { phrased = null; }
  }
  const body = phrased ?? lines.map((l) => `- ${l}`).join('\n');
  const text = `${t(locale, phrased ? (end ? 'tg.recapHead' : 'tg.recapSoFar') : (end ? 'tg.recapAsSaid' : 'tg.recapSoFarAsSaid'))}\n${body}`.slice(0, 3900);
  if (end) await withTenantTx(p.db, bid, (tx) => closeSession(tx, bid, sessionId, body, phrased !== null, by, now));
  return text;
}

/** A write in someone's words → proposed with a yes and a no (or made at once for a trusted member). Null: not a write. */
async function proposeFromWords(p: GroupPorts, bid: BusinessId, groupId: string, member: Member, text: string, locale: Locale, now: Date):
  Promise<{ text: string; buttons?: { text: string; data: string }[] } | null> {
  const zone = await withTenantTx(p.db, bid, (tx) => zoneOf(tx, bid));
  const today = dayKey(now, zone);
  let w: Awaited<ReturnType<TeamGroupModel['understand']>>['write'];
  try {
    const r = await asWorkspace(bid, () => p.model.understand({ text, today, weekday: formatWeekday('en', today) }));
    await p.spent(bid, { llmCalls: 1, inputTokens: r.usage.inputTokens, outputTokens: r.usage.outputTokens, cachedInputTokens: r.usage.cachedInputTokens ?? 0 }).catch(() => undefined);
    w = r.write;
  } catch { return { text: t(locale, 'tg.write.notUnderstood') }; }
  if (!w) return null;
  let payload: WritePayload; let summary: string;
  if (w.kind === 'draft') {
    const found = await withTenantTx(p.db, bid, (tx) => customerByName(tx, bid, w.customer));
    if (found.kind === 'none') return { text: t(locale, 'tg.write.noCustomer', { name: w.customer }) };
    if (found.kind === 'many') return { text: t(locale, 'tg.write.manyCustomers', { name: w.customer, list: found.names.join(', ') }) };
    payload = { kind: 'draft', conversationId: found.conversationId, customer: found.name, message: w.message };
    summary = t(locale, 'tg.write.draft', { customer: found.name, message: w.message });
  } else {
    // A past day is never written: "Tuesday" means the next one.
    const entry = readEntry({ title: w.title, day: w.day, from: w.from ?? '', to: w.to ?? '' }, zone);
    if (!entry.ok || w.day < today) return { text: t(locale, 'tg.write.notUnderstood') };
    payload = { kind: w.kind, title: entry.entry.title, startsAt: entry.entry.startsAt.toISOString(), endsAt: entry.entry.endsAt?.toISOString() ?? null, allDay: entry.entry.allDay };
    const when = whenOf(locale, entry.entry.startsAt, entry.entry.allDay, zone);
    summary = t(locale, w.kind === 'calendar' ? 'tg.write.calendar' : 'tg.write.reminder', { title: entry.entry.title, when });
  }
  const id = await withTenantTx(p.db, bid, (tx) => proposeWrite(tx, bid, groupId, payload, summary, member, now));
  if (member.trusted) {
    const write = await withTenantTx(p.db, bid, (tx) => waitingWrite(tx, groupId, id, now));
    return { text: write ? await decide(p, bid, write, member, true, locale, now) : t(locale, 'tg.write.none') };
  }
  return { text: summary, buttons: [{ text: t(locale, 'tg.yes'), data: `w:${id}:y` }, { text: t(locale, 'tg.no'), data: `w:${id}:n` }] };
}

const whenOf = (locale: Locale, at: Date, allDay: boolean, zone: string): string =>
  allDay ? formatDayLong(locale, at, zone) : `${formatDayLong(locale, at, zone)} ${formatTime(locale, at, zone)}`;

/** The yes (made) or the no (declined) of a matched team member. The sentence the group is told. */
async function decide(p: GroupPorts, bid: BusinessId, w: Write, member: Member, yes: boolean, locale: Locale, now: Date): Promise<string> {
  return withTenantTx(p.db, bid, async (tx) => {
    if (!yes) return (await decideWrite(tx, bid, w, member, 'declined', null, now)) ? t(locale, 'tg.write.declined') : t(locale, 'tg.write.none');
    const zone = await zoneOf(tx, bid);
    const by = member.personId ?? member.displayName;
    const pl = w.payload;
    if (pl.kind === 'draft') {
      const waiting = (await sql<{ w: string | null }>`select owner_unsent_reply as w from conversations where id = ${pl.conversationId}::uuid and business_id = ${bid}::uuid`.execute(tx)).rows[0];
      if (!waiting) return t(locale, 'tg.write.noCustomer', { name: pl.customer });
      if (waiting.w && waiting.w.trim() !== '') {
        await decideWrite(tx, bid, w, member, 'declined', null, now);
        return t(locale, 'tg.write.wordsWaiting', { customer: pl.customer });
      }
      await keepUnsentReply(tx, bid, pl.conversationId, pl.message);
      await decideWrite(tx, bid, w, member, 'done', pl.conversationId, now);
      return t(locale, 'tg.write.done.draft', { customer: pl.customer });
    }
    const startsAt = new Date(pl.startsAt);
    const entryId = await addEntry(tx, bid, { title: pl.title, startsAt, endsAt: pl.endsAt ? new Date(pl.endsAt) : null, allDay: pl.allDay }, by);
    if (!(await decideWrite(tx, bid, w, member, 'done', entryId, now))) return t(locale, 'tg.write.none');
    const when = whenOf(locale, startsAt, pl.allDay, zone);
    return t(locale, pl.kind === 'calendar' ? 'tg.write.done.calendar' : 'tg.write.done.reminder', { title: pl.title, when });
  });
}

async function handlePress(p: GroupPorts, u: GroupPress, locale: Locale, now: Date): Promise<void> {
  const m = /^w:([0-9a-f-]{36}):([yn])$/.exec(u.data);
  const route = await routeGroup(p.db, 'telegram', u.chatId);
  if (!m || !route) { await p.api.answerPress(u.callbackId); return; }
  const bid = route.businessId;
  const member = await withTenantTx(p.db, bid, (tx) => meetMember(tx, bid, route.groupId, u.fromId, u.fromName));
  if (!member.isTeam) { await p.api.answerPress(u.callbackId, t(locale, 'tg.write.guest')); return; }
  const w = await withTenantTx(p.db, bid, (tx) => waitingWrite(tx, route.groupId, m[1]!, now));
  if (!w) { await p.api.answerPress(u.callbackId, t(locale, 'tg.write.none')); await p.api.dropButtons(u.chatId, u.messageId); return; }
  const said = await decide(p, bid, w, member, m[2] === 'y', locale, now);
  await p.api.answerPress(u.callbackId);
  await p.api.dropButtons(u.chatId, u.messageId);
  const signed = await withTenantTx(p.db, bid, (tx) => sign(tx, bid, locale, `${said} (${member.displayName})`));
  await p.api.send(u.chatId, signed, { replyTo: u.messageId });
}

/** One customer by the name a team member wrote: their newest conversation. Never one of the owner's own tests. */
async function customerByName(tx: Tx, bid: BusinessId, name: string):
  Promise<{ kind: 'one'; conversationId: string; name: string } | { kind: 'none' } | { kind: 'many'; names: string[] }> {
  const q = name.trim().replace(/[%_\\]/g, (c) => `\\${c}`);
  const rows = (await sql<{ client_id: string; name: string; conversation_id: string }>`
    select distinct on (cl.id) cl.id::text as client_id, cl.display_name as name, c.id::text as conversation_id
      from clients cl join conversations c on c.client_id = cl.id and c.business_id = ${bid}::uuid and not c.owner_testing
     where cl.business_id = ${bid}::uuid and cl.display_name is not null
       and (lower(cl.display_name) = lower(${name.trim()}) or cl.display_name ilike ${`${q}%`} or cl.display_name ilike ${`% ${q}%`})
     order by cl.id, c.updated_at desc nulls last
     limit 6`.execute(tx)).rows;
  const exact = rows.filter((r) => r.name.toLowerCase() === name.trim().toLowerCase());
  const pick = exact.length === 1 ? exact : rows;
  if (pick.length === 0) return { kind: 'none' };
  if (pick.length > 1) return { kind: 'many', names: pick.slice(0, 5).map((r) => r.name) };
  return { kind: 'one', conversationId: pick[0]!.conversation_id, name: pick[0]!.name };
}

/** Every five minutes: sessions past their three hours are recapped in their group; reminders whose time came are said. */
export async function sweepGroups(p: GroupPorts): Promise<{ sessions: number; reminders: number }> {
  const now = (p.now ?? (() => new Date()))();
  let sessions = 0; let reminders = 0;
  for (const bid of await workspacesDue(p.db, now)) {
    const due = await withTenantTx(p.db, bid, async (tx) => ({ s: await sessionsDue(tx, now), r: await remindersDue(tx, now), locale: await ownerLocale(tx, bid) }));
    for (const s of due.s) {
      const text = await recapOf(p, bid, s.id, due.locale, 'timeout', now, true);
      const signed = await withTenantTx(p.db, bid, (tx) => sign(tx, bid, due.locale, `${t(due.locale, 'tg.notesTimedOut')}\n${text}`));
      await p.api.send(s.chatId, signed);
      sessions += 1;
    }
    for (const r of due.r) {
      // Marked first: a reminder is said at most once, even when Telegram does not take it.
      await withTenantTx(p.db, bid, (tx) => markReminded(tx, r.id, now));
      const signed = await withTenantTx(p.db, bid, (tx) => sign(tx, bid, due.locale, t(due.locale, 'tg.reminder', { title: r.title })));
      await p.api.send(r.chatId, signed);
      reminders += 1;
    }
  }
  return { sessions, reminders };
}

async function ownerLocale(tx: Tx, bid: BusinessId): Promise<Locale> {
  const l = (await sql<{ l: string | null }>`select owner_locale as l from businesses where id = ${bid}::uuid`.execute(tx)).rows[0]?.l ?? null;
  return localeOfMember(l);
}

