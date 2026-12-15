import { type Money, usd } from '../../src/core/types/money.js';
/**
 * The homeware shop: an invented shop, Juniper Home, with products, customers and conversations. Nothing in it is real.
 *
 * One deterministic source, `demoSeedSql()`, for the tests and for a local demo (`DEMO=home bash tools/demo.sh`). It
 * sells one piece or a hundred, so it also shows a price that falls with the quantity. Every id is fixed,
 * so seeding again never duplicates.
 */

/**
 * The id namespace every demo id derives from. M22: `demoSeedSql` can re-issue
 * the whole shop under a DIFFERENT namespace, which is what makes the
 * integration suite repeatable — each run seeds its own tenant instead of
 * mutating one shared shop and failing confusingly on the second run.
 */
export const DEMO_NAMESPACE = 'de300000';

/**
 * The same buyer number, in another namespace's tenant. Keeps the country code
 * and the trailing buyer index so the number still reads like the buyer it
 * belongs to; only the middle digits move. Exported so a test can compute
 * exactly what was seeded rather than guessing.
 *
 * G21 — EIGHT digits now, not six. `client_channels` is unique on the number
 * across every tenant, so two namespaces that land on the same block share one
 * number, and the second tenant's rows are dropped by `on conflict do nothing`
 * — leaving seeded buyers nobody can reply to, which is the exact failure the
 * seed was changed to prevent. Six digits gave 900,000 blocks and collided in
 * practice; eight gives 90,000,000 and the seed now checks rather than hopes
 * (tools/seed-demo.mjs).
 */
export function demoPhone(phone: string, namespace: string): string {
  if (namespace === DEMO_NAMESPACE) return phone;
  const block = String((parseInt(namespace.slice(0, 8), 16) % 90_000_000) + 10_000_000);
  return phone.replace(/^(\d{2})\d{8}/, (_m, cc: string) => cc + block);
}

const B = 'de300000-0000-4000-8000-0000000000b1';   // business id
const pid = (n: number) => `de300000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
const cid = (n: number) => `de300000-0000-4000-8000-0000000002${String(n).padStart(2, '0')}`;
const vid = (n: number) => `de300000-0000-4000-8000-0000000003${String(n).padStart(2, '0')}`;

export const DEMO_BUSINESS = {
  id: B,
  name: 'Juniper Home (demo)',
  employeeName: 'Nomi',
} as const;

export type DemoProduct = {
  readonly id: string; readonly sku: string; readonly name: string; readonly nameZh: string;
  readonly category: string; readonly unit: string; readonly moq: number;
  readonly leadTimeDays: number; readonly floor: Money;
  /** [minQty, unit price amount] ascending, in the product's own currency */
  readonly tiers: readonly (readonly [number, number])[];
  readonly aliases: readonly (readonly [string, string])[];  // [alias, language]
};

const P = (n: number, sku: string, name: string, nameZh: string, category: string,
  moq: number, lead: number, floor: number,
  tiers: readonly (readonly [number, number])[],
  aliases: readonly (readonly [string, string])[]): DemoProduct =>
  ({ id: pid(n), sku, name, nameZh, category, unit: 'pcs', moq, leadTimeDays: lead, floor: usd(String(floor)), tiers, aliases }); // a written literal: its text is the decimal written

export const DEMO_PRODUCTS: readonly DemoProduct[] = [
  P(1, 'ZX-100', 'Canvas Tote Bag 38x40cm', '帆布袋', 'bags', 1, 3, 9.00,
    [[1, 14.00], [25, 12.50], [100, 11.00]],
    [['canvas bag', 'en'], ['tote bag', 'en'], ['cotton shopping bag', 'en'], ['帆布包', 'zh'], ['canvs bag', 'typo'], ['حقيبة قماش', 'ar']]),
  P(2, 'ZX-200', 'Stainless Steel Thermos 500ml', '保温杯', 'drinkware', 1, 3, 19.00,
    [[1, 28.00], [25, 25.00], [100, 22.00]],
    [['thermos', 'en'], ['vacuum flask', 'en'], ['insulated bottle', 'en'], ['保温瓶', 'zh'], ['termos', 'typo']]),
  P(3, 'ZX-210', 'Ceramic Coffee Mug 350ml', '陶瓷杯', 'drinkware', 1, 3, 8.00,
    [[1, 13.00], [25, 11.50], [100, 10.00]],
    [['ceramic mug', 'en'], ['coffee cup', 'en'], ['马克杯', 'zh']]),
  P(4, 'ZX-300', 'LED String Lights 10m', 'LED灯串', 'lighting', 1, 3, 12.00,
    [[1, 19.00], [25, 17.00], [100, 14.50]],
    [['string lights', 'en'], ['fairy lights', 'en'], ['灯串', 'zh'], ['أضواء زينة', 'ar']]),
  P(5, 'ZX-310', 'Solar Garden Lamp', '太阳能草坪灯', 'lighting', 1, 5, 21.00,
    [[1, 32.00], [25, 29.00], [100, 25.00]],
    [['solar lamp', 'en'], ['garden light', 'en'], ['太阳能灯', 'zh']]),
  P(6, 'ZX-400', 'Microfiber Cleaning Cloth Set', '清洁布套装', 'home', 1, 3, 5.00,
    [[1, 9.00], [25, 8.00], [100, 6.50]],
    [['cleaning cloth', 'en'], ['microfiber towel', 'en'], ['抹布', 'zh']]),
  P(7, 'ZX-410', 'Silicone Kitchen Utensil Set 5pc', '硅胶厨具套装', 'home', 1, 3, 18.00,
    [[1, 27.00], [25, 24.00], [100, 21.00]],
    [['kitchen utensils', 'en'], ['silicone spatula set', 'en'], ['厨具', 'zh']]),
  P(8, 'ZX-500', 'Foldable Storage Box 40L', '折叠收纳箱', 'home', 1, 4, 13.00,
    [[1, 21.00], [25, 18.50], [100, 16.00]],
    [['storage box', 'en'], ['folding organizer', 'en'], ['收纳盒', 'zh']]),
  P(9, 'ZX-600', 'Kids Water Bottle with Straw', '儿童吸管杯', 'drinkware', 1, 3, 10.00,
    [[1, 16.00], [25, 14.00], [100, 12.00]],
    [['kids bottle', 'en'], ['straw cup', 'en'], ['儿童水杯', 'zh']]),
  P(10, 'ZX-700', 'Bamboo Cutting Board', '竹砧板', 'home', 1, 3, 15.00,
    [[1, 24.00], [25, 21.50], [100, 18.50]],
    [['cutting board', 'en'], ['bamboo chopping board', 'en'], ['砧板', 'zh']]),
  P(11, 'ZX-800', 'Travel Cosmetic Bag', '化妆包', 'bags', 1, 3, 9.00,
    [[1, 15.00], [25, 13.00], [100, 11.50]],
    [['cosmetic bag', 'en'], ['makeup pouch', 'en'], ['化妆袋', 'zh'], ['حقيبة مكياج', 'ar']]),
  P(12, 'ZX-900', 'Reusable Shopping Trolley Bag', '购物车袋', 'bags', 1, 4, 22.00,
    [[1, 34.00], [25, 30.00], [100, 26.00]],
    [['trolley bag', 'en'], ['shopping cart bag', 'en'], ['购物袋', 'zh']]),
];

export type DemoBuyer = {
  readonly id: string; readonly name: string; readonly country: string;
  readonly countryZh: string; readonly phone: string; readonly language: string;
  readonly vip: boolean;
};

export const DEMO_BUYERS: readonly DemoBuyer[] = [
  { id: cid(1), name: 'Ahmed Al-Rashid', country: 'AE', countryZh: '阿联酋', phone: '971500000101', language: 'ar', vip: true },
  { id: cid(2), name: 'Sara Hassan', country: 'SA', countryZh: '沙特', phone: '966500000102', language: 'ar', vip: false },
  { id: cid(3), name: 'Ivan Petrov', country: 'RU', countryZh: '俄罗斯', phone: '79100000103', language: 'en', vip: false },
  { id: cid(4), name: 'Mohammed Noor', country: 'EG', countryZh: '埃及', phone: '201000000104', language: 'ar', vip: true },
  { id: cid(5), name: 'Fatima Zahra', country: 'MA', countryZh: '摩洛哥', phone: '212600000105', language: 'fr', vip: false },
  { id: cid(6), name: 'David Okafor', country: 'NG', countryZh: '尼日利亚', phone: '2348000000106', language: 'en', vip: false },
];

type DemoConversation = {
  readonly id: string; readonly buyer: DemoBuyer; readonly phase: string;
  readonly productSku: string | null; readonly quantity: number | null;
  readonly messages: readonly { readonly dir: 'inbound' | 'outbound'; readonly text: string; readonly minsAgo: number }[];
};

export const DEMO_CONVERSATIONS: readonly DemoConversation[] = [
  { id: vid(1), buyer: DEMO_BUYERS[0]!, phase: 'commercial_discussion', productSku: 'ZX-200', quantity: 100,
    messages: [
      { dir: 'inbound', text: 'Salam, how much for 100 of the 500ml thermos? They are gifts for our team', minsAgo: 260 },
      { dir: 'outbound', text: 'For 100 of the Stainless Steel Thermos 500ml: $22.00 each.', minsAgo: 255 },
      { dir: 'inbound', text: 'Ok let me check with my partner', minsAgo: 200 },
    ] },
  { id: vid(2), buyer: DEMO_BUYERS[1]!, phase: 'qualification', productSku: 'ZX-100', quantity: null,
    messages: [
      { dir: 'inbound', text: 'Do you have canvas bags? I saw one in your story', minsAgo: 120 },
    ] },
  { id: vid(3), buyer: DEMO_BUYERS[2]!, phase: 'clarification', productSku: null, quantity: null,
    messages: [
      { dir: 'inbound', text: 'Hi, I just moved and I need a few things for the kitchen', minsAgo: 480 },
      { dir: 'outbound', text: 'Welcome! We have storage, kitchen and cleaning things. What do you need first?', minsAgo: 476 },
    ] },
  { id: vid(4), buyer: DEMO_BUYERS[3]!, phase: 'confirmation', productSku: 'ZX-300', quantity: 2,
    messages: [
      { dir: 'inbound', text: 'Yes, 2 of the LED string lights at $19.00, send them to Alexandria', minsAgo: 1500 },
      { dir: 'outbound', text: 'Confirmed: 2 LED String Lights 10m at $19.00 each. Your invoice comes today.', minsAgo: 1490 },
    ] },
  { id: vid(5), buyer: DEMO_BUYERS[4]!, phase: 'warm_intake', productSku: null, quantity: null,
    messages: [
      { dir: 'inbound', text: '[photo of a canvas tote bag] do you have 2 like this?', minsAgo: 6 },
    ] },
];

const esc = (s: string): string => s.replace(/'/g, "''");

/** Idempotent seed — every insert is `on conflict do nothing`; safe to re-run. */
export function demoSeedSql(namespace: string = DEMO_NAMESPACE): string {
  const out: string[] = [
    `-- demo homeware shop seed (generated by tests/shops/homeShop.ts — do not hand-edit)`,
    `insert into businesses (id, name, timezone, default_language, engine) values`,
    `  ('${B}', '${esc(DEMO_BUSINESS.name)}', 'UTC', 'en', 'service')`,
    `  on conflict (id) do nothing;`,
    `insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine) values`,
    `  ('${B}', 'whatsapp', 'DEMO_PNID', 'demo-no-secret', 'service') on conflict (channel, external_ref) do nothing;`,
    `insert into channels (business_id, kind, status, display_phone, connected_at) values`,
    `  ('${B}', 'whatsapp', 'connected', '+1 555 0100', now()) on conflict (business_id, kind) do nothing;`,
  ];

  for (const p of DEMO_PRODUCTS) {
    out.push(
      `insert into products (id, business_id, sku, name, name_zh, category, unit, moq, lead_time_days, price_usd_per_unit) values`,
      `  ('${p.id}', '${B}', '${p.sku}', '${esc(p.name)}', '${esc(p.nameZh)}', '${p.category}', '${p.unit}', ${p.moq}, ${p.leadTimeDays}, ${p.tiers[0]![1]})`,
      `  on conflict (business_id, sku) do nothing;`,
      `insert into pricing_policy (business_id, product_id, floor_price_usd, currency, max_discount_pct, human_required_above_pct) values`,
      `  ('${B}', '${p.id}', ${p.floor.amount}, '${p.floor.currency}', 8, 5) on conflict (business_id, product_id) do nothing;`,
    );
    for (const [minQty, price] of p.tiers) {
      out.push(`insert into price_tiers (product_id, min_qty, unit_price_usd) values ('${p.id}', ${minQty}, ${price}) on conflict (product_id, min_qty) do nothing;`);
    }
    for (const [alias, lang] of p.aliases) {
      const type = lang === 'typo' ? 'typo' : lang === 'en' ? 'common' : lang;
      out.push(`insert into product_aliases (product_id, alias, language, alias_type) values ('${p.id}', '${esc(alias)}', '${lang === 'typo' ? 'en' : lang}', '${type}') on conflict do nothing;`);
    }
  }

  for (const b of DEMO_BUYERS) {
    out.push(
      `insert into clients (id, business_id, display_name, phone, country, preferred_language, is_vip) values`,
      `  ('${b.id}', '${B}', '${esc(b.name)}', '${b.phone}', '${b.country}', '${b.language}', ${b.vip}) on conflict (id) do nothing;`,
      // G21 — THE NUMBER HE CAN BE REACHED ON. This was missing, and the demo
      // told a false story because of it: `enqueueOutboundRow` returns null
      // when a conversation's client has no channel identity, so approving a
      // draft on any seeded conversation reported "sent" while nothing was
      // queued, nothing was refused, and nothing appeared on the blocked list.
      // Every other read went wrong the same quiet way — his window read as
      // expired, and once messaging was activated he would have read as a
      // number that is not on her list.
      //
      // `last_inbound_at` is his own 24-hour window (0042), set to when he last
      // wrote in this seed, so the demo's windows are open the way a live
      // conversation's would be.
      `insert into client_channels (client_id, channel, channel_user_id, last_inbound_at) values`,
      `  ('${b.id}', 'whatsapp', '${b.phone.replace(/[^0-9]/g, '')}', now() - interval '1 hour')`,
      `  on conflict (business_id, channel, channel_user_id) do nothing;`,
    );
  }

  for (const c of DEMO_CONVERSATIONS) {
    const product = DEMO_PRODUCTS.find((p) => p.sku === c.productSku) ?? null;
    out.push(
      `insert into conversations (id, business_id, client_id, channel, phase) values`,
      `  ('${c.id}', '${B}', '${c.buyer.id}', 'whatsapp', '${c.phase}') on conflict (id) do nothing;`,
      `insert into conversation_state (conversation_id, phase, identified_product_id, product_confidence, inquiry_quantity, inquiry_unit, turn_count) values`,
      `  ('${c.id}', '${c.phase}', ${product ? `'${product.id}'` : 'null'}, ${product ? '0.90' : '0.00'}, ${c.quantity ?? 'null'}, ${c.quantity ? `'pcs'` : 'null'}, ${c.messages.length})`,
      `  on conflict (conversation_id) do nothing;`,
    );
    c.messages.forEach((m, i) => {
      out.push(
        `insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values`,
        `  ('${c.id}', 'demo-${c.id.slice(-4)}-${i}', '${m.dir}', 'text', '${esc(m.text)}', now() - interval '${m.minsAgo} minutes')`,
        `  on conflict do nothing;`,
      );
    });
  }

  out.push(
    `insert into autonomy_policy (business_id, capability) select '${B}', c from (values ('greet'),('qualify'),('recommend'),('quote'),('negotiate'),('confirm_order'),('follow_up')) v(c) on conflict do nothing;`,
    `update autonomy_policy set mode = 'auto', time_window = '22:00-07:00' where business_id = '${B}' and capability in ('greet','qualify');`,
  );
  const sql = out.join('\n');
  if (namespace === DEMO_NAMESPACE) return sql;
  // Every demo id derives from DEMO_NAMESPACE, so re-namespacing the ids is a
  // single substitution. The namespace is eight hex characters that appear
  // nowhere else in the generated text — asserted by a test, since a
  // substitution that hit a product name would corrupt the seed silently.
  let out2 = sql.replaceAll(DEMO_NAMESPACE, namespace);
  // Phone numbers need it too: until 0155 `client_channels` was UNIQUE on
  // (channel, channel_user_id) across ALL businesses, and a second tenant
  // reusing the demo numbers silently lost every row to `on conflict do
  // nothing`. Unique per workspace now; namespaced still, so no seed's buyer is
  // ever another tenant's by accident.
  for (const b of DEMO_BUYERS) out2 = out2.replaceAll(b.phone, demoPhone(b.phone, namespace));
  return out2;
}
