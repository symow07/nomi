import { describe, it, expect } from 'vitest';
import { parseGroupUpdate } from '../../src/teamGroups/telegramGroup.js';
import { parseTelegramUpdate } from '../../src/channels/telegram/adapter.js';
import { intentOf, localeOfMember, normaliseCode } from '../../src/teamGroups/intent.js';
import { entriesFor, levelNow, MONEY_ENTRIES, PUBLIC_ENTRIES } from '../../src/teamGroups/access.js';
import { CATALOGUE } from '../../src/advisor/catalogue.js';
import { newTeamCode, codeHash } from '../../src/db/teamGroups.js';

/**
 * Block G (0255) — the group path's fixed rules: which group messages are to the bot, what a message to it asks, and
 * what a group may be told. The database and the worker are tests/integration/team-groups.test.ts.
 */
const BOT = { id: '777000111', username: 'NomiDoesBot' };
const msg = (text: string, o: { chat?: string; type?: string; from?: number; isBot?: boolean; reply?: number; entities?: unknown[] } = {}) => ({
  update_id: 1,
  message: {
    message_id: 42, date: 1_764_000_000, text,
    from: { id: o.from ?? 555, is_bot: o.isBot ?? false, first_name: 'Sara', last_name: 'K', language_code: 'en' },
    chat: { id: Number(o.chat ?? -100123), type: o.type ?? 'supergroup', title: 'Shop team' },
    ...(o.reply ? { reply_to_message: { message_id: 9, from: { id: o.reply } } } : {}),
    ...(o.entities ? { entities: o.entities } : {}),
  },
});

describe('a group message, as the group path reads it', () => {
  it('names the bot: addressed, and the name is taken out of what was asked', () => {
    const u = parseGroupUpdate(msg('@NomiDoesBot where is order 1042?'), BOT);
    expect(u).toMatchObject({ kind: 'message', chatId: '-100123', addressed: true, body: 'where is order 1042?', fromName: 'Sara K', command: null });
  });

  it('a command to the bot, with or without its name; another bot\'s command is not ours', () => {
    expect(parseGroupUpdate(msg('/link@NomiDoesBot ABCD-EFGH'), BOT)).toMatchObject({ addressed: true, command: 'link', body: 'ABCD-EFGH' });
    expect(parseGroupUpdate(msg('/notes'), BOT)).toMatchObject({ addressed: true, command: 'notes' });
    expect(parseGroupUpdate(msg('/link@OtherBot ABCD-EFGH'), BOT)).toMatchObject({ addressed: false, command: null });
    expect(parseGroupUpdate(msg('/weather'), BOT)).toMatchObject({ addressed: false });
  });

  it('a reply to the bot\'s own message is to the bot; a reply to anyone else is not', () => {
    expect(parseGroupUpdate(msg('yes', { reply: 777000111 }), BOT)).toMatchObject({ addressed: true, repliesToBot: 9 });
    expect(parseGroupUpdate(msg('yes', { reply: 123 }), BOT)).toMatchObject({ addressed: false, repliesToBot: null });
  });

  it('anything else in the group is not addressed (the webhook drops it)', () => {
    expect(parseGroupUpdate(msg('lunch at 1?'), BOT)).toMatchObject({ addressed: false });
  });

  it('a private chat, a bot, a channel or no text is not a group message; and the customer path never reads a group', () => {
    expect(parseGroupUpdate(msg('@NomiDoesBot hi', { type: 'private', chat: '555' }), BOT)).toBeNull();
    expect(parseGroupUpdate(msg('@NomiDoesBot hi', { isBot: true }), BOT)).toBeNull();
    expect(parseGroupUpdate(msg('@NomiDoesBot hi', { type: 'channel' }), BOT)).toBeNull();
    expect(parseGroupUpdate({ update_id: 1, message: { message_id: 1, chat: { id: -1, type: 'group' }, from: { id: 1 } } }, BOT)).toBeNull();
    expect(parseGroupUpdate('nonsense', BOT)).toBeNull();
    expect(parseTelegramUpdate(BOT.id, msg('@NomiDoesBot where is my order'))).toEqual([]);
  });

  it('a button press under one of the bot\'s messages', () => {
    const u = parseGroupUpdate({ update_id: 2, callback_query: { id: 'cb1', data: 'w:abc:y', from: { id: 555, first_name: 'Sara' },
      message: { message_id: 50, chat: { id: -100123, type: 'supergroup' } } } }, BOT);
    expect(u).toEqual({ kind: 'press', chatId: '-100123', callbackId: 'cb1', messageId: 50, fromId: '555', fromName: 'Sara', language: null, data: 'w:abc:y' });
  });
});

describe('what a message to the bot asks', () => {
  const ask = (body: string, command: string | null = null) => intentOf({ body, command });
  it('the group\'s own words, in the owner pages\' languages', () => {
    expect(ask('ABCD-EFGH', 'link')).toEqual({ kind: 'link', code: 'ABCD-EFGH' });
    expect(ask('link abcdefgh')).toEqual({ kind: 'link', code: 'abcdefgh' });
    expect(ask('KMNP-QRST', 'me')).toEqual({ kind: 'me', code: 'KMNP-QRST' });
    for (const w of ['take notes', 'Take notes.', '记笔记', 'toma notas', 'prends des notes', 'سجل الملاحظات']) expect(ask(w).kind).toBe('notes');
    for (const w of ['stop', 'Stop!', '停止', 'para', 'arrête', 'توقف']) expect(ask(w).kind).toBe('stop');
    for (const w of ['recap', '总结', 'resumen', 'ملخص']) expect(ask(w).kind).toBe('recap');
    for (const w of ['yes', 'OK', '是', 'oui', 'نعم']) expect(ask(w).kind).toBe('yes');
    for (const w of ['no', 'cancel', '不', 'non', 'لا']) expect(ask(w).kind).toBe('no');
    expect(ask('').kind).toBe('help');
    expect(ask('link not-a-code!!').kind).toBe('help');
  });

  it('a write is asked in a write\'s words; anything else is a question', () => {
    expect(ask('add a supplier call Tuesday 3pm').kind).toBe('write');
    expect(ask('remind us Friday to restock').kind).toBe('write');
    expect(ask('tell Sara her order shipped').kind).toBe('write');
    expect(ask('提醒大家周五补货').kind).toBe('write');
    expect(ask('where is order 1042?').kind).toBe('question');
    expect(ask('what is on today?').kind).toBe('question');
  });

  it('the answer\'s language is the asker\'s, where the owner pages speak it', () => {
    expect(localeOfMember('es')).toBe('es');
    expect(localeOfMember('zh-hans')).toBe('zh');
    expect(localeOfMember('de')).toBe('en');
    expect(localeOfMember(null)).toBe('en');
  });

  it('a code is one code however it is typed; codes are eight letters of the alphabet, hashed', () => {
    expect(normaliseCode('abcd-efgh')).toBe('ABCDEFGH');
    expect(codeHash('abcd-efgh')).toBe(codeHash('ABCDEFGH'));
    expect(newTeamCode()).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(codeHash('ABCD-EFGH')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('what a group may be told', () => {
  it('public: only what any customer may know', () => {
    expect(entriesFor('public', true)).toEqual(PUBLIC_ENTRIES);
    for (const id of PUBLIC_ENTRIES) expect(CATALOGUE.some((e) => e.id === id)).toBe(true);
    expect(entriesFor('public', true)).not.toContain('B1');
  });

  it('team: everything Ask Nomi answers, money only where it is on', () => {
    const noMoney = entriesFor('team', false);
    for (const id of MONEY_ENTRIES) expect(noMoney).not.toContain(id);
    expect(noMoney).toContain('B1');
    expect(noMoney).toContain('D11');
    // Rule 189 — every entry but P1 (the app page Copilot is opened over; a group chat has none).
    expect(entriesFor('team', true)).toEqual(CATALOGUE.map((e) => e.id).filter((id) => id !== 'P1'));
  });

  it('the team level holds only while everyone in the group is a matched team member', () => {
    const team = { access: 'team' as const, matchedTeam: 3, allMetAreTeam: true };
    expect(levelNow({ ...team, memberCount: 4 })).toBe('team');       // three people and the bot
    expect(levelNow({ ...team, memberCount: 5 })).toBe('public');     // someone Nomi has not met
    expect(levelNow({ ...team, memberCount: null })).toBe('public');  // Telegram would not say
    expect(levelNow({ ...team, memberCount: 4, allMetAreTeam: false })).toBe('public'); // a guest wrote
    expect(levelNow({ ...team, access: 'public', memberCount: 4 })).toBe('public');     // the owner never raised it
  });
});
