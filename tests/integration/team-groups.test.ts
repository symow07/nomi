import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import type { GroupApi } from '../../src/teamGroups/telegramApi.js';
import type { GroupMessage, GroupPress } from '../../src/teamGroups/telegramGroup.js';
import type { AdvisorModel, TeamGroupModel } from '../../src/llm/ports.js';

/**
 * Block G (0255) — THE ASSISTANT IN A STAFF GROUP, end to end against the database with a fake Telegram and a fake
 * model (the spec's "proven by" for G1–G5):
 *
 *   G1  an unlinked group gets one line; a link code works once, in one workspace, within its hour;
 *   G2  a message that does not tag the bot, outside a notes session, leaves no row anywhere;
 *   G3  a group with a guest, or one the owner never raised, is offered only the public entries; money only where on;
 *   G4  notes: lines kept while a session runs, the recap kept and the lines deleted at stop, three hours at most;
 *   G5  a write waits for a matched member's yes (a guest's press is refused); a reply for a customer lands in the
 *       reply box, never sent; a reminder is said once.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const SHOP = `7e6a0000-0000-4000-8000-${RUN}0001`;
const OTHER = `7e6a0000-0000-4000-8000-${RUN}0002`;
const BOT = { id: '700000001', username: 'NomiTestBot' };
// A Monday at 10:00 UTC, always ahead of the database's own clock: codes and due times are read against the later of
// now() and the caller's time (0255), so a fixed date in the past would expire every code the run makes.
const NOW = (() => {
  const d = new Date(Date.now() + 2 * 86_400_000); d.setUTCHours(10, 0, 0, 0);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d;
})();
const DAY = (plus: number) => new Date(NOW.getTime() + plus * 86_400_000).toISOString().slice(0, 10);

type Sent = { chat: string; text: string; buttons?: readonly { text: string; data: string }[] };

d('Block G · the assistant in a staff group (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let client: typeof import('../../src/db/client.js');
  let tg: typeof import('../../src/db/teamGroups.js');
  let handle: typeof import('../../src/teamGroups/handle.js');
  let admin: pg.Client;
  let sent: Sent[] = [];
  let presses: { id: string; text?: string }[] = [];
  let memberCount: number | null = null;
  let offered: string[][] = [];
  let pick: string | null = 'F1';
  let write: Awaited<ReturnType<TeamGroupModel['understand']>>['write'] = null;
  let recapText: string | null = null;
  let spent = 0;
  let now = NOW;
  let msgId = 100;
  let owner = ''; let amina = ''; let accountant = ''; let otherPerson = ''; let sara = '';

  const api: GroupApi = {
    send: async (chat, text, o = {}) => { sent.push({ chat, text, ...(o.buttons ? { buttons: o.buttons } : {}) }); msgId += 1; return msgId; },
    answerPress: async (id, text) => { presses.push({ id, ...(text ? { text } : {}) }); },
    memberCount: async () => memberCount,
    dropButtons: async () => undefined,
  };
  const usage = { inputTokens: 10, outputTokens: 5 };
  const advisorModel: AdvisorModel = {
    recognise: async ({ entries }) => { offered.push(entries.map((e) => e.id)); return { pick: pick ? { id: pick, period: null, customer: null, product: null, reference: null } : null, usage }; },
    phrase: async () => ({ text: null, usage }),
  };
  const model: TeamGroupModel = {
    understand: async () => ({ write, usage }),
    recap: async () => ({ text: recapText, usage }),
  };
  const ports = () => ({
    db, advisorDb: db, advisorModel, model, api, bot: BOT, now: () => now,
    allowanceUsed: async () => false,
    spent: async (_b: string, s: { llmCalls: number }) => { spent += s.llmCalls; },
  });

  const message = (chat: string, from: number, text: string, o: { command?: string | null; body?: string; addressed?: boolean } = {}): GroupMessage => ({
    kind: 'message', chatId: chat, chatTitle: 'Team', messageId: 1, fromId: String(from), fromName: `Member ${from}`, language: 'en',
    text, addressed: o.addressed ?? true, command: o.command ?? null, body: o.body ?? text, repliesToBot: null, at: now,
  });
  const say = (chat: string, from: number, text: string, o: Parameters<typeof message>[3] = {}) => handle.handleGroupUpdate(ports(), message(chat, from, text, o));
  const press = (chat: string, from: number, data: string): Promise<void> =>
    handle.handleGroupUpdate(ports(), { kind: 'press', chatId: chat, callbackId: `cb-${randomUUID()}`, messageId: 5, fromId: String(from), fromName: `Member ${from}`, language: 'en', data } satisfies GroupPress);
  const last = () => sent[sent.length - 1]!;
  const count = async (table: string, where = 'true', args: unknown[] = []) => Number((await admin.query(`select count(*)::int as n from ${table} where ${where}`, args)).rows[0].n);
  const asShop = <T>(biz: string, fn: (tx: import('../../src/db/client.js').Tx) => Promise<T>) => client.withTenantTx(db, biz as never, fn);
  const linkCode = (biz: string) => asShop(biz, (tx) => tg.makeCode(tx, biz as never, 'group', null, owner, now));
  let chatN = 0;
  const newChat = () => { chatN += 1; return `-100${RUN.replace(/[^0-9]/g, '').padEnd(6, '7').slice(0, 6)}${chatN}`; };
  /** A linked group, with Amina (101) matched to the team member. */
  const linked = async (): Promise<{ chat: string; group: string }> => {
    const chat = newChat();
    await say(chat, 101, `/link@NomiTestBot ${await linkCode(SHOP)}`, { command: 'link', body: (await (async () => '')()) });
    return { chat, group: '' };
  };

  beforeAll(async () => {
    client = await import('../../src/db/client.js');
    tg = await import('../../src/db/teamGroups.js');
    handle = await import('../../src/teamGroups/handle.js');
    db = client.createDb(DATABASE_URL!);
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    for (const [id, name] of [[SHOP, `Group Shop ${RUN}`], [OTHER, `Group Other ${RUN}`]] as const) {
      await admin.query(`insert into businesses (id, name, owner_locale, timezone) values ($1, $2, 'en', 'UTC')`, [id, name]);
    }
    const person = async (biz: string, name: string, isOwner: boolean, kind = 'team') =>
      (await admin.query(`insert into people (business_id, name, is_owner, kind) values ($1, $2, $3, $4) returning id::text as id`, [biz, name, isOwner, kind])).rows[0].id as string;
    owner = (await admin.query(`select id::text as id from people where business_id = $1 and is_owner and archived_at is null`, [SHOP])).rows[0]?.id ?? await person(SHOP, 'Owner', true);
    amina = await person(SHOP, 'Amina', false);
    accountant = await person(SHOP, 'Ledger Lu', false, 'accountant');
    otherPerson = await person(OTHER, 'Other Staff', false);
    sara = (await admin.query(`insert into clients (business_id, display_name) values ($1, $2) returning id::text as id`, [SHOP, `Sara Lee ${RUN}`])).rows[0].id;
    await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'whatsapp')`, [SHOP, sara]);
  });

  afterAll(async () => {
    await admin?.end();
    await db?.destroy();
  });

  beforeEach(() => { sent = []; presses = []; offered = []; memberCount = null; pick = 'F1'; write = null; recapText = null; now = NOW; });

  // A linked group, Amina (101) matched by her own code; returns the chat and the group's id.
  const teamGroup = async (): Promise<{ chat: string; group: string }> => {
    const chat = newChat();
    const code = await linkCode(SHOP);
    await say(chat, 101, `/link@NomiTestBot ${code}`, { command: 'link', body: code });
    const group = (await admin.query(`select id::text as id from team_groups where chat_id = $1 and unlinked_at is null`, [chat])).rows[0].id as string;
    const mine = await asShop(SHOP, (tx) => tg.makeCode(tx, SHOP as never, 'member', amina, owner, now));
    await say(chat, 101, `/me ${mine}`, { command: 'me', body: mine });
    return { chat, group };
  };

  it('G1 · an unlinked group is told how to link, once, and nothing is kept', async () => {
    const chat = newChat();
    const before = await count('team_group_members');
    await say(chat, 101, '@NomiTestBot what is on today?', { body: 'what is on today?' });
    expect(sent).toHaveLength(1);
    expect(last().text).toContain('/link@NomiTestBot');
    expect(await count('team_group_members')).toBe(before);
    expect(await count('team_groups', 'chat_id = $1', [chat])).toBe(0);
    expect(offered).toEqual([]); // the model was never asked
  });

  it('G1 · a link code links one group, once, for its own workspace; used, expired or mistyped, it links nothing', async () => {
    const code = await linkCode(SHOP);
    const a = newChat(); const b = newChat();
    await say(a, 101, `/link ${code}`, { command: 'link', body: code });
    expect(last().text).toContain(`Group Shop ${RUN}`);
    expect((await admin.query(`select business_id::text as b from team_groups where chat_id = $1`, [a])).rows[0].b).toBe(SHOP);
    await say(b, 101, `/link ${code}`, { command: 'link', body: code });
    expect(await count('team_groups', 'chat_id = $1', [b])).toBe(0);
    expect(last().text).toContain('did not work');
    const old = await asShop(SHOP, (tx) => tg.makeCode(tx, SHOP as never, 'group', null, owner, new Date(NOW.getTime() - 2 * 3_600_000)));
    await say(b, 101, `/link ${old}`, { command: 'link', body: old });
    expect(await count('team_groups', 'chat_id = $1', [b])).toBe(0);
    // A linked chat cannot be taken by another workspace's code.
    const theirs = await linkCode(OTHER);
    await say(a, 101, `/link ${theirs}`, { command: 'link', body: theirs });
    expect((await admin.query(`select business_id::text as b from team_groups where chat_id = $1 and unlinked_at is null`, [a])).rows.map((r) => r.b)).toEqual([SHOP]);
    // The code is kept only as its hash.
    expect(await count('team_group_codes', "code_hash = $1", [code])).toBe(0);
  });

  it('G2 · a message that does not tag the bot, outside a session, leaves no row anywhere and is not queued', async () => {
    const { chat } = await teamGroup();
    const queued: unknown[] = [];
    const lines = await count('team_note_lines');
    const events = await count('team_group_events');
    const r = await handle.observeGroupUpdate(db, message(chat, 202, 'lunch at 1?', { addressed: false }), async (u) => { queued.push(u); });
    expect(r).toBe('dropped');
    expect(queued).toEqual([]);
    expect(await count('team_note_lines')).toBe(lines);
    expect(await count('team_group_events')).toBe(events);
    expect(await count('team_group_members', "platform_user_id = '202'")).toBe(0);
  });

  it('G3 · a guest, or a group never raised, is answered from the public entries only', async () => {
    const { chat, group } = await teamGroup();
    await say(chat, 101, 'what is on today?');
    expect(offered.at(-1)!.sort()).toEqual(['E5', 'F1', 'F5', 'H2', 'H2n', 'H3']);
    // Raised to team, and Telegram counts two people and the bot, but only Amina is matched: still public.
    await asShop(SHOP, (tx) => tg.setGroup(tx, SHOP as never, group, { access: 'team' }, owner));
    memberCount = 3;
    await say(chat, 101, 'who is waiting?');
    expect(offered.at(-1)).not.toContain('B1');
    // A model that names an entry outside them is "unknown": no read runs.
    pick = 'D1';
    await say(chat, 101, 'how much did we sell?');
    expect(last().text).toContain('not everyone here is a matched team member');
  });

  it('G3 · everyone matched and the owner raised it: the team\'s entries, money only where on, and a guest who writes drops it', async () => {
    const { chat, group } = await teamGroup();
    await asShop(SHOP, (tx) => tg.setGroup(tx, SHOP as never, group, { access: 'team' }, owner));
    memberCount = 2; // Amina and the bot
    await say(chat, 101, 'who is waiting?');
    expect(offered.at(-1)).toContain('B1');
    expect(offered.at(-1)).not.toContain('D1');
    await asShop(SHOP, (tx) => tg.setGroup(tx, SHOP as never, group, { money: true }, owner));
    await say(chat, 101, 'how much did we sell?');
    expect(offered.at(-1)).toContain('D1');
    // A guest writes to the bot: met, and the group is public again.
    memberCount = 3;
    await say(chat, 303, 'hello');
    await say(chat, 101, 'who is waiting?');
    expect(offered.at(-1)).not.toContain('B1');
    expect(spent).toBeGreaterThan(0); // every model call is on the ledger
  });

  it('G4 · notes: lines kept while a session runs; at stop the recap is kept and the lines are deleted', async () => {
    const { chat, group } = await teamGroup();
    // A guest cannot start notes.
    await say(chat, 404, 'take notes');
    expect(await count('team_note_sessions', 'group_id = $1', [group])).toBe(0);
    await say(chat, 101, 'take notes');
    expect(last().text).toContain('Taking notes');
    const queued: unknown[] = [];
    for (const [who, text] of [[101, 'We ship the totes on Tuesday'], [404, 'I will call the printer']] as const) {
      expect(await handle.observeGroupUpdate(db, message(chat, who, text, { addressed: false }), async (u) => { queued.push(u); })).toBe('kept');
    }
    // The command to stop is not a line.
    expect(await handle.observeGroupUpdate(db, message(chat, 101, '@NomiTestBot stop', { body: 'stop' }), async (u) => { queued.push(u); })).toBe('queued');
    const session = (await admin.query(`select id::text as id from team_note_sessions where group_id = $1`, [group])).rows[0].id as string;
    expect(await count('team_note_lines', 'session_id = $1', [session])).toBe(2);
    recapText = '- Member 101: ship the totes on Tuesday\n- Member 404: call the printer';
    await say(chat, 101, 'stop');
    expect(last().text).toContain('Recap of the notes');
    expect(await count('team_note_lines', 'session_id = $1', [session])).toBe(0);
    const s = (await admin.query(`select recap, recap_phrased, ended_at from team_note_sessions where id = $1`, [session])).rows[0];
    expect(s.ended_at).not.toBeNull();
    expect(s.recap_phrased).toBe(true);
  });

  it('G4 · a recap that adds what was not said is thrown away: the lines themselves are the recap', async () => {
    const { chat, group } = await teamGroup();
    await say(chat, 101, 'take notes');
    await handle.observeGroupUpdate(db, message(chat, 101, 'Order 12 boxes', { addressed: false }), async () => undefined);
    recapText = '- Order 40 boxes by Friday';
    await say(chat, 101, 'stop');
    expect(last().text).toContain('Member 101: Order 12 boxes');
    const s = (await admin.query(`select recap, recap_phrased from team_note_sessions where group_id = $1`, [group])).rows[0];
    expect(s.recap_phrased).toBe(false);
    expect(s.recap).not.toContain('40');
  });

  it('G4 · three hours at most: the sweep recaps a session past its end, in its group', async () => {
    const { chat, group } = await teamGroup();
    await say(chat, 101, 'take notes');
    await handle.observeGroupUpdate(db, message(chat, 101, 'Shoot moved to Thursday', { addressed: false }), async () => undefined);
    now = new Date(NOW.getTime() + 3 * 3_600_000 + 60_000);
    sent = [];
    const r = await handle.sweepGroups(ports());
    expect(r.sessions).toBeGreaterThanOrEqual(1);
    expect(sent.some((m) => m.chat === chat && m.text.includes('Three hours'))).toBe(true);
    expect(await count('team_note_lines l join team_note_sessions s on s.id = l.session_id', 's.group_id = $1', [group])).toBe(0);
  });

  it('G5 · a write waits for a matched member\'s yes; a guest\'s press is refused; the yes puts it on the calendar', async () => {
    const { chat, group } = await teamGroup();
    write = { kind: 'calendar', title: 'Supplier call', day: DAY(1), from: '15:00', to: null };
    await say(chat, 101, 'add a supplier call Tuesday 3pm');
    const ask = last();
    expect(ask.text).toContain('Supplier call');
    expect(ask.buttons?.map((b) => b.text)).toEqual(['Yes', 'No']);
    const yes = ask.buttons![0]!.data;
    const before = await count('calendar_entries', 'business_id = $1', [SHOP]);
    await press(chat, 505, yes);
    expect(presses.at(-1)?.text).toContain('Only a team member');
    expect(await count('calendar_entries', 'business_id = $1', [SHOP])).toBe(before);
    await press(chat, 101, yes);
    expect(await count('calendar_entries', "business_id = $1 and title = 'Supplier call'", [SHOP])).toBe(before + 1);
    expect(last().text).toContain('Added to the calendar');
    // Pressed again: nothing more is written.
    await press(chat, 101, yes);
    expect(await count('calendar_entries', "business_id = $1 and title = 'Supplier call'", [SHOP])).toBe(before + 1);
    expect(await count('team_group_writes', "group_id = $1 and state = 'done'", [group])).toBe(1);
  });

  it('G5 · a reply for a customer goes into that conversation\'s reply box, and nothing is sent', async () => {
    const { chat } = await teamGroup();
    const outbound = await count('outbound_messages', 'business_id = $1', [SHOP]).catch(() => 0);
    write = { kind: 'draft', customer: `Sara Lee ${RUN}`, message: 'Your order has shipped.' };
    await say(chat, 101, `tell Sara Lee ${RUN} her order shipped`);
    expect(last().text).toContain('Your order has shipped.');
    await say(chat, 101, 'yes');
    expect(last().text).toContain('waiting in the Inbox');
    const words = (await admin.query(`select owner_unsent_reply as w from conversations where client_id = $1`, [sara])).rows[0].w;
    expect(words).toBe('Your order has shipped.');
    expect(await count('outbound_messages', 'business_id = $1', [SHOP]).catch(() => 0)).toBe(outbound);
    // Words already waiting in the box are never overwritten.
    write = { kind: 'draft', customer: `Sara Lee ${RUN}`, message: 'Something else.' };
    await say(chat, 101, `tell Sara Lee ${RUN} something else`);
    await say(chat, 101, 'yes');
    expect(last().text).toContain('already holds words');
    expect((await admin.query(`select owner_unsent_reply as w from conversations where client_id = $1`, [sara])).rows[0].w).toBe('Your order has shipped.');
    // Deleting the customer takes the replies asked for them in the group; the group and its history stay.
    const theirs = `team_group_writes w join conversations c on c.id = w.conversation_id`;
    expect(await count(theirs, 'c.client_id = $1', [sara])).toBe(2);
    const erased = (await admin.query(`select erase_customer_rows($1::uuid, $2::uuid, null, false) as r`, [SHOP, sara])).rows[0].r;
    expect(erased.erased.team_group_writes).toBe(2);
    expect(await count('team_group_writes', "kind = 'draft' and business_id = $1", [SHOP])).toBe(0);
    expect(await count('team_groups', 'business_id = $1', [SHOP])).toBeGreaterThan(0);
  });

  it('G5 · a trusted member\'s own request is made at once; a reminder is said once, at its time', async () => {
    const { chat, group } = await teamGroup();
    const member = (await admin.query(`select id::text as id from team_group_members where group_id = $1 and platform_user_id = '101'`, [group])).rows[0].id as string;
    expect(await asShop(SHOP, (tx) => tg.setTrusted(tx, SHOP as never, member, true, owner))).toBe(true);
    write = { kind: 'reminder', title: 'Restock totes', day: DAY(0), from: '11:00', to: null };
    await say(chat, 101, 'remind us at 11 to restock totes');
    expect(last().buttons).toBeUndefined();
    expect(last().text).toContain('remind this group');
    now = new Date(NOW.getTime() + 3_600_000 + 30_000);
    sent = [];
    await handle.sweepGroups(ports());
    await handle.sweepGroups(ports());
    expect(sent.filter((m) => m.chat === chat && m.text.includes('Reminder: Restock totes'))).toHaveLength(1);
  });

  it('isolation · another workspace sees no group of this one; a person of another workspace cannot be matched', async () => {
    const { group } = await teamGroup();
    const seen = await asShop(OTHER, async (tx) => (await tx.selectFrom('team_groups' as never).selectAll().execute()).length);
    expect(seen).toBe(0);
    const member = (await admin.query(`select id::text as id from team_group_members where group_id = $1 limit 1`, [group])).rows[0].id as string;
    expect(await asShop(SHOP, (tx) => tg.matchMember(tx, SHOP as never, member, otherPerson, owner))).toBe(false);
    expect(await asShop(OTHER, (tx) => tg.matchMember(tx, OTHER as never, member, otherPerson, owner))).toBe(false);
    // An accountant's own code cannot be made: a group's team member is never the accountant.
    await expect(asShop(SHOP, (tx) => tg.makeCode(tx, SHOP as never, 'member', accountant, owner))).rejects.toThrow();
  });

  it('unlink · the group stops answering; an open session ends and its lines are deleted', async () => {
    const { chat, group } = await teamGroup();
    await say(chat, 101, 'take notes');
    await handle.observeGroupUpdate(db, message(chat, 101, 'secret plan', { addressed: false }), async () => undefined);
    expect(await asShop(SHOP, (tx) => tg.unlinkGroup(tx, SHOP as never, group, owner))).toBe(true);
    expect(await count('team_note_lines l join team_note_sessions s on s.id = l.session_id', 's.group_id = $1', [group])).toBe(0);
    await say(chat, 101, 'what is on today?');
    expect(last().text).toContain('/link@NomiTestBot');
    // The app role deletes nothing here.
    const r = await asShop(SHOP, (tx) => import('kysely').then(({ sql }) => sql`delete from team_group_events where group_id = ${group}::uuid`.execute(tx))).catch((e: Error) => e);
    expect(r).toBeInstanceOf(Error);
  });

  void linked;
});
