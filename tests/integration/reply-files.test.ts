import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { seedRunTenant, flashSaid, flashWasRefusal } from './tenant.js';

/**
 * 0247 (the owner, 2026-12-01) — A FILE AND A VOICE MESSAGE FROM THE REPLY BOX, end to end against real Postgres and
 * the real route table:
 *
 *   whoever holds the conversation attaches a picture or a PDF, or records their voice → what it is comes from its own
 *   bytes → Nomi keeps it and serves it at an unguessable address → ONE row on the one outbound path, at that address,
 *   which the worker's own rule (`servedByNomi`) accepts. A channel that cannot carry it is told so and nothing is
 *   kept. The app role can add a file and never change or remove one.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const id = (n: number) => `cc246000-0000-4000-8000-${RUN}${String(n).padStart(4, '0')}`;
const BIZ = id(1); const CLIENT = id(2); const MS = id(3); const IG = id(4); const CLIENT2 = id(5);
const SECRET = 'a-test-session-secret-of-sufficient-length';
const CODE = 'reply-files-owner-code';
const BASE = 'https://nomi.example.com';
const BOUNDARY = '----replyfiles';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from(`ihdr-${RUN}`)]);
const PDF = Buffer.from(`%PDF-1.7 ${RUN}`);
const OGG = Buffer.from(`OggS-${RUN}`);
/** An MP4 recording as Safari writes it: the box's size, then `ftyp`. */
const M4A = Buffer.concat([Buffer.from([0, 0, 0, 0x1c]), Buffer.from(`ftypM4A -${RUN}`)]);
const GIF = Buffer.from(`GIF89a-${RUN}`);

d('0247 · a file and a voice message from the reply box (requires DATABASE_URL)', () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let owner = '';

  const tx = async <T>(fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(BIZ); if (!bid.ok) throw new Error('fixture');
    return withTenantTx(db, bid.value, fn);
  };
  const send = (conv: string, as: 'attach' | 'voice', bytes: Buffer, name: string, label = 'application/octet-stream') => app.inject({
    method: 'POST', url: `/app/inbox/${conv}/${as}`,
    headers: { cookie: owner, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: Buffer.concat([
      Buffer.from(`--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${label}\r\n\r\n`),
      bytes, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)]),
  });
  const post = (url: string) => app.inject({ method: 'POST', url, payload: '', headers: { cookie: owner, 'content-type': 'application/x-www-form-urlencoded' } });
  const rows = (conv: string) => tx((t) => sql<{ kind: string; media_url: string | null; body: string; origin: string }>`
    select kind, media_url, body, origin from outbound_messages where conversation_id = ${conv} order by created_at, id`.execute(t).then((r) => r.rows));
  const kept = (conv: string) => tx((t) => sql<{ kind: string; media_type: string; filename: string; token: string }>`
    select kind, media_type, filename, token from reply_files where conversation_id = ${conv} order by created_at, id`.execute(t).then((r) => r.rows));

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await tx(async (t) => {
      await sql`insert into businesses (id, name) values (${BIZ}, 'Reply Files Test')`.execute(t);
      await sql`insert into clients (id, business_id, display_name) values (${CLIENT}, ${BIZ}, 'Amira'), (${CLIENT2}, ${BIZ}, 'Noor')`.execute(t);
      await sql`insert into client_channels (client_id, channel, channel_user_id, last_inbound_at)
                values (${CLIENT}, 'messenger', ${'psid-' + RUN}, now() - interval '1 hour'),
                       (${CLIENT2}, 'instagram', ${'igsid-' + RUN}, now() - interval '1 hour')`.execute(t);
      await sql`insert into conversations (id, business_id, client_id, channel) values (${MS}, ${BIZ}, ${CLIENT}, 'messenger'), (${IG}, ${BIZ}, ${CLIENT2}, 'instagram')`.execute(t);
      await sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
                values (${MS}, ${'ms-' + RUN}, 'inbound', 'text', 'Can you send the price list?', now() - interval '1 hour'),
                       (${IG}, ${'ig-' + RUN}, 'inbound', 'text', 'Hi', now() - interval '1 hour')`.execute(t);
    });
    process.env['PILOT_BUSINESS_ID'] = BIZ;
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET,
      employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled',
      secureCookie: false, messagingEnabled: true, publicBaseUrl: BASE,
      kickOutbound: async () => {}, kickDrive: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    owner = String((await app.inject({
      method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    })).headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(owner).not.toBe('');
  }, 60_000);

  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('a conversation nobody holds offers no tools and takes no file', async () => {
    const page = await app.inject({ method: 'GET', url: `/app/inbox/${MS}`, headers: { cookie: owner } });
    expect(page.body).not.toContain(`/app/inbox/${MS}/attach`);
    expect(flashWasRefusal(await send(MS, 'attach', PNG, 'tote.png'), SECRET)).toBe(true);
    expect(await kept(MS)).toEqual([]);
    expect(await rows(MS)).toEqual([]);
  });

  it('held: the box draws its tools; a picture is kept, served, and is one picture row at Nomi’s address', async () => {
    expect((await post(`/app/inbox/${MS}/takeover`)).statusCode).toBe(302);
    const page = await app.inject({ method: 'GET', url: `/app/inbox/${MS}`, headers: { cookie: owner } });
    expect(page.body).toContain(`action="/app/inbox/${MS}/attach"`);
    expect(page.body).toContain(`action="/app/inbox/${MS}/voice"`);
    expect(page.body).toContain('data-tk-emoji');

    // The label lies (a PDF's); the bytes are a PNG.
    expect(flashSaid(await send(MS, 'attach', PNG, 'tote.png', 'application/pdf'), SECRET)).toBe('Sent.');
    const [file] = await kept(MS);
    expect(file).toMatchObject({ kind: 'image', media_type: 'image/png', filename: 'tote.png' });
    expect(file!.token.length).toBeGreaterThanOrEqual(43);
    expect(await rows(MS)).toEqual([{ kind: 'image', media_url: `${BASE}/media/${file!.token}`, body: '', origin: 'owner' }]);
    const { servedByNomi } = await import('../../src/outbound/worker.js');
    expect(servedByNomi(`${BASE}/media/${file!.token}`, BASE)).toBe(true);
    const served = await app.inject({ method: 'GET', url: `/media/${file!.token}` });
    expect(served.statusCode).toBe(200);
    expect(served.headers['content-type']).toBe('image/png');
    expect(served.headers['x-content-type-options']).toBe('nosniff');
    expect(served.rawPayload.equals(PNG)).toBe(true);
  });

  it('a PDF goes as a document, under a plain name; a voice message as audio', async () => {
    expect(flashSaid(await send(MS, 'attach', PDF, 'Price list (2026).pdf'), SECRET)).toBe('Sent.');
    expect(flashSaid(await send(MS, 'voice', M4A, 'blob'), SECRET)).toBe('Voice message sent.');
    const files = await kept(MS);
    expect(files.map((f) => [f.kind, f.media_type, f.filename])).toEqual([
      ['image', 'image/png', 'tote.png'], ['document', 'application/pdf', 'Price-list-2026.pdf'], ['audio', 'audio/mp4', 'voice-message.m4a']]);
    const out = await rows(MS);
    expect(out.map((r) => r.kind)).toEqual(['image', 'document', 'audio']);
    expect(out[1]!.media_url).toBe(`${BASE}/media/${files[1]!.token}/Price-list-2026.pdf`);
    expect(out[2]!.media_url).toBe(`${BASE}/media/${files[2]!.token}/voice-message.m4a`);
    expect(out.every((r) => r.body === '' && r.origin === 'owner')).toBe(true);

    const pdf = await app.inject({ method: 'GET', url: `/media/${files[1]!.token}/Price-list-2026.pdf` });
    expect(pdf.statusCode).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.rawPayload.equals(PDF)).toBe(true);
    const voice = await app.inject({ method: 'GET', url: `/media/${files[2]!.token}/voice-message.m4a` });
    expect(voice.headers['content-type']).toBe('audio/mp4');
    // Another name, another token: nothing.
    expect((await app.inject({ method: 'GET', url: `/media/${files[1]!.token}/other.pdf` })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: `/media/${'q'.repeat(43)}/voice-message.m4a` })).statusCode).toBe(404);

    // Once each has left, the timeline shows it (what `transition(…, 'sent')` writes, channels.ts): the picture
    // drawn, the file a named door, the voice message a player.
    await tx((t) => sql`
      insert into messages (conversation_id, external_id, direction, input_type, text_content, image_url, sent_at)
      select conversation_id, 'out:' || id, 'outbound', 'image', body, media_url, now() from outbound_messages where conversation_id = ${MS}`.execute(t));
    const page = await app.inject({ method: 'GET', url: `/app/inbox/${MS}`, headers: { cookie: owner } });
    expect(page.body).toContain(`src="/media/${files[0]!.token}"`);
    expect(page.body).toContain(`<audio controls preload="none" src="/media/${files[2]!.token}/voice-message.m4a"`);
    expect(page.body).toContain(`href="/media/${files[1]!.token}/Price-list-2026.pdf"`);
  });

  it('what is not a picture, a PDF or a recording is refused by its own bytes; nothing is kept', async () => {
    const before = (await kept(MS)).length;
    expect(flashSaid(await send(MS, 'attach', Buffer.from('MZ-an-executable'), 'invoice.pdf', 'application/pdf'), SECRET))
      .toBe('Only a picture (JPEG, PNG, WebP), a GIF or a PDF can be sent from here.');
    expect(flashSaid(await send(MS, 'voice', PNG, 'blob'), SECRET)).toBe('The recording could not be read. Record it again.');
    expect(flashSaid(await send(MS, 'attach', OGG, 'song.ogg'), SECRET)).toBe('Only a picture (JPEG, PNG, WebP), a GIF or a PDF can be sent from here.');
    // Messenger takes no Ogg recording: said, and nothing kept.
    expect(flashSaid(await send(MS, 'voice', OGG, 'blob'), SECRET)).toBe('This browser\'s recording is not one this channel accepts. Try Safari.');
    expect((await kept(MS)).length).toBe(before);
    expect((await rows(MS)).length).toBe(before);
  });

  it('Instagram: a GIF goes as the picture it is; a PDF and an Ogg recording are refused, and say so', async () => {
    expect((await post(`/app/inbox/${IG}/takeover`)).statusCode).toBe(302);
    expect(flashSaid(await send(IG, 'attach', GIF, 'party.gif'), SECRET)).toBe('Sent.');
    expect(flashWasRefusal(await send(IG, 'attach', PDF, 'list.pdf'), SECRET)).toBe(true);
    expect(flashSaid(await send(IG, 'voice', OGG, 'blob'), SECRET)).toBe('This browser\'s recording is not one this channel accepts. Try Safari.');
    const files = await kept(IG);
    expect(files.map((f) => [f.kind, f.media_type, f.filename])).toEqual([['image', 'image/gif', 'party.gif']]);
    expect(await rows(IG)).toEqual([{ kind: 'image', media_url: `${BASE}/media/${files[0]!.token}`, body: '', origin: 'owner' }]);
    expect((await app.inject({ method: 'GET', url: `/media/${files[0]!.token}` })).headers['content-type']).toBe('image/gif');
  });

  it('the app role adds a file and never changes or removes one; the bytes are reached only by the token', async () => {
    await expect(tx((t) => sql`delete from reply_files where conversation_id = ${MS}`.execute(t))).rejects.toThrow(/permission denied/);
    await expect(tx((t) => sql`update reply_files set filename = 'x.pdf' where conversation_id = ${MS}`.execute(t))).rejects.toThrow(/permission denied/);
    for (const probe of ['', 'short', 'q'.repeat(43)]) {
      const r = await sql<{ n: number }>`select count(*)::int as n from reply_file(${probe})`.execute(db);
      expect(r.rows[0]!.n, probe).toBe(0);
    }
  });
});
