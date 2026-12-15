import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import type { BusinessId } from '../../src/core/types/ids.js';

/**
 * Rule 193 — the website-chat customer's page now, over Postgres: the path their latest message came from while it is
 * recent, and the facts the owner approved from that very page of her own site, less one that disagrees with what she
 * taught. Another site's page, another page, an old note: none of it.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `e7930000-0000-4000-8000-${RUN}0001` as BusinessId;
const VISITOR = `v${RUN}${'c'.repeat(23)}`;
const HOST = `shop-${RUN}.example`;

d('rule 193 · the customer\'s page now (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let conv = '';
  const tx = async <T>(fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, BIZ, fn);
  };
  const reading = async (source: string, content: string): Promise<void> => {
    const p = (await admin.query(`insert into knowledge_proposals (business_id, source, lines, created_by, decided_at, written) values ($1, $2, '[]', 'owner', now(), 1) returning id`, [BIZ, source])).rows[0].id;
    await admin.query(`insert into product_knowledge (business_id, product_id, kind, label, content, source, from_proposal) values ($1, null, 'faq', 'From the site', $2, 'owner_confirmed', $3)`, [BIZ, content, p]);
  };

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    await admin.query(`insert into businesses (id, name, kind, country) values ($1, $2, 'online_shop', 'US')`, [BIZ, `Verbena ${RUN}`]);
    await admin.query(`insert into web_chat_look (business_id, site_url, site_hosts) values ($1, $2, $3)`, [BIZ, `https://${HOST}`, [HOST, `www.${HOST}`]]);
    const client = (await admin.query(`insert into clients (business_id, display_name) values ($1, 'Ana') returning id::text as id`, [BIZ])).rows[0].id;
    await admin.query(`insert into client_channels (client_id, channel, channel_user_id, business_id) values ($1, 'web_chat', $2, $3)`, [client, VISITOR, BIZ]);
    conv = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'web_chat') returning id::text as id`, [BIZ, client])).rows[0].id;
    await reading(`https://${HOST}/pages/shipping`, 'Shipping is free over 50 USD.');
    await reading(`https://www.${HOST}/pages/shipping/`, 'Delivery takes 2 days.');
    await reading(`https://www.${HOST}/pages/shipping/`, 'Parcels are packed in recycled paper.');
    await reading(`https://${HOST}/pages/returns`, 'Returns within 30 days.');
    await reading(`https://other-${RUN}.example/pages/shipping`, 'Shipping is 9 USD everywhere.');
    // What she taught herself, and a line from the page that disagrees with it: hers wins.
    await admin.query(`insert into product_knowledge (business_id, product_id, kind, label, content, source) values ($1, null, 'faq', 'Delivery', 'Delivery takes 4 days.', 'owner_confirmed')`, [BIZ]);
  }, 60_000);
  afterAll(async () => { await admin?.end(); await db?.destroy(); });

  it('no page noted: null', async () => {
    const { pageNow } = await import('../../src/db/webChatVisits.js');
    expect(await tx((t) => pageNow(t, BIZ, conv, new Date()))).toBeNull();
  });

  it('the page they wrote from, with what she approved from it on her own site only, hers winning a clash', async () => {
    const v = await import('../../src/db/webChatVisits.js');
    await tx((t) => v.notePage(t, BIZ, VISITOR, '/pages/shipping'));
    const now = await tx((t) => v.pageNow(t, BIZ, conv, new Date()));
    expect(now?.path).toBe('/pages/shipping');
    expect(now?.facts.map((f) => f.content).sort()).toEqual(['Parcels are packed in recycled paper.', 'Shipping is free over 50 USD.']);
  });

  it('a product page she never had read: the path, no facts', async () => {
    const v = await import('../../src/db/webChatVisits.js');
    await tx((t) => v.notePage(t, BIZ, VISITOR, '/products/rose-lip-oil'));
    expect(await tx((t) => v.pageNow(t, BIZ, conv, new Date()))).toEqual({ path: '/products/rose-lip-oil', facts: [] });
  });

  it('a page noted an hour ago is not where they are now', async () => {
    const v = await import('../../src/db/webChatVisits.js');
    await admin.query(`update web_chat_visits set page_at = now() - interval '1 hour' where business_id = $1`, [BIZ]);
    expect(await tx((t) => v.pageNow(t, BIZ, conv, new Date()))).toBeNull();
  });
});
