/**
 * The public site's demo workspace: an invented clothing brand, Halden Studio,
 * whose customers write over WhatsApp, Instagram, Messenger and e-mail. The
 * site is English only (the owner, 2026-11-28, 20:52 UTC), so every customer
 * writes in English; the brand still serves en/zh/ar.
 *
 * The site's screenshots are taken from it (the owner, 2026-11-28: "seed a new
 * local demo: an invented clothing brand, customers in English, Chinese and
 * Arabic. Nothing touches production"). LOCAL ONLY: `tools/seed-site-demo.mjs`
 * refuses any database that is not on this machine.
 *
 * Every name, number and address here is invented. Phone numbers sit in
 * reserved fiction ranges, e-mail addresses on example.com.
 *
 * No minimum order, no lead time, no quote language: a shop selling to people.
 */

const NS = '5d0e0000';
const id = (kind: string, n: number): string => `${NS}-0000-4000-8000-${kind}${String(n).padStart(12 - kind.length, '0')}`;

export const SITE_DEMO_BUSINESS_ID = id('b', 1);
const B = SITE_DEMO_BUSINESS_ID;
const ASSISTANT = id('a', 1);
const OWNER = id('f', 1);

export const SITE_DEMO = {
  name: 'Halden Studio',
  assistant: 'Nomi',
  owner: 'Maren Halden',
  timezone: 'Europe/London',
} as const;

type Lang = 'en' | 'zh' | 'ar';
type Channel = 'whatsapp' | 'instagram' | 'messenger' | 'email' | 'tiktok' | 'telegram' | 'web_chat';

/** How a product's photo is drawn (tools/render-site-demo-photos.mjs). */
interface Look { shape: string; color: string; backdrop: string; ground?: string; accent?: string }
/** `two` — the price each when two are bought: the site's first screen offers the linen shirt at $63 for two ($126). */
interface Product { n: number; sku: string; name: string; price: number; floor: number; two?: number; aliases: [string, Lang][]; look: Look }
const PRODUCTS: Product[] = [
  { n: 1, sku: 'HS-LIN-01', name: 'Linen shirt', price: 70, floor: 56, two: 63, aliases: [['linen shirt', 'en'], ['亚麻衬衫', 'zh'], ['قميص كتان', 'ar']], look: { shape: 'shirt', color: '#d8c4a2', backdrop: '#e9e4dc' } },
  { n: 2, sku: 'HS-TRS-02', name: 'Wide-leg trousers', price: 84, floor: 72, aliases: [['wide leg trousers', 'en'], ['阔腿裤', 'zh'], ['بنطال واسع', 'ar']], look: { shape: 'trousers', color: '#34405a', backdrop: '#e6e2db' } },
  { n: 3, sku: 'HS-DRS-03', name: 'Wrap dress', price: 96, floor: 82, aliases: [['wrap dress', 'en'], ['裹身裙', 'zh'], ['فستان ملفوف', 'ar']], look: { shape: 'dress', color: '#2e2b2a', backdrop: '#ece6de' } },
  { n: 4, sku: 'HS-SCF-04', name: 'Silk scarf', price: 42, floor: 36, aliases: [['silk scarf', 'en'], ['真丝围巾', 'zh'], ['وشاح حرير', 'ar']], look: { shape: 'scarf', color: '#9a3b2e', backdrop: '#e8e3da', ground: '#f3eadb', accent: '#d9a441' } },
  { n: 5, sku: 'HS-CRD-05', name: 'Merino cardigan', price: 110, floor: 94, aliases: [['merino cardigan', 'en'], ['美利奴开衫', 'zh'], ['كارديغان مرينو', 'ar']], look: { shape: 'cardigan', color: '#9b9a94', backdrop: '#ebe6de' } },
  { n: 6, sku: 'HS-TEE-06', name: 'Organic cotton tee', price: 38, floor: 32, aliases: [['cotton tee', 'en'], ['t-shirt', 'en'], ['纯棉T恤', 'zh'], ['تيشيرت قطن', 'ar']], look: { shape: 'tee', color: '#f1ece3', backdrop: '#dcd6cc' } },
  { n: 7, sku: 'HS-JKT-07', name: 'Denim jacket', price: 128, floor: 108, aliases: [['denim jacket', 'en'], ['牛仔夹克', 'zh'], ['جاكيت جينز', 'ar']], look: { shape: 'jacket', color: '#5b7595', backdrop: '#e8e4dd' } },
  { n: 8, sku: 'HS-SKT-08', name: 'Pleated midi skirt', price: 88, floor: 75, aliases: [['pleated skirt', 'en'], ['midi skirt', 'en'], ['百褶裙', 'zh'], ['تنورة بليسيه', 'ar']], look: { shape: 'skirt', color: '#7b7a4e', backdrop: '#ebe6de' } },
  { n: 9, sku: 'HS-BNI-09', name: 'Ribbed beanie', price: 32, floor: 27, aliases: [['beanie', 'en'], ['针织帽', 'zh'], ['قبعة صوف', 'ar']], look: { shape: 'beanie', color: '#a5583c', backdrop: '#e7e2da' } },
  { n: 10, sku: 'HS-TOT-10', name: 'Canvas tote', price: 46, floor: 39, aliases: [['tote bag', 'en'], ['tote', 'en'], ['帆布包', 'zh'], ['حقيبة قماش', 'ar']], look: { shape: 'tote', color: '#e3d8c2', backdrop: '#d9d3c8' } },
  { n: 11, sku: 'HS-BLT-11', name: 'Leather belt', price: 54, floor: 46, aliases: [['belt', 'en'], ['皮带', 'zh'], ['حزام جلد', 'ar']], look: { shape: 'belt', color: '#8a5634', backdrop: '#e9e4dc' } },
  { n: 12, sku: 'HS-TRN-12', name: 'Trench coat', price: 189, floor: 160, aliases: [['trench coat', 'en'], ['trench', 'en'], ['风衣', 'zh'], ['معطف ترنش', 'ar']], look: { shape: 'coat', color: '#c29c6c', backdrop: '#e6e1d9' } },
];
/** The products, for the photo tool. */
export const SITE_DEMO_PRODUCTS: readonly Pick<Product, 'sku' | 'name' | 'look'>[] = PRODUCTS;
const pid = (n: number): string => id('d', n);

interface Msg { dir: 'inbound' | 'outbound'; text: string; ago: number }
interface Customer {
  n: number; name: string; lang: Lang; country: string; channel: Channel; handle: string;
  product: number; phase: string; messages: Msg[];
  /** A reply that waits for the owner. `quote` carries the price it names. */
  draft?: { capability: string; text: string; ago: number; quote?: { qty: number; unit: number } };
  /** How many they bought: an order in this conversation (generated customers only). */
  bought?: number;
}

/** Minutes ago. */
const CUSTOMERS: Customer[] = [
  { n: 1, name: 'Emma Clarke', lang: 'en', country: 'GB', channel: 'instagram', handle: '17841400000000101', product: 1, phase: 'commercial_discussion',
    messages: [
      { dir: 'inbound', text: 'Hi! Is the linen shirt still in sand, size M?', ago: 42 },
      { dir: 'outbound', text: 'Hi Emma, yes, sand in M is in stock. It’s $70.', ago: 41 },
      { dir: 'inbound', text: 'I’d like two. Could you do $50 each?', ago: 6 },
    ],
    draft: { capability: 'negotiate', ago: 5, quote: { qty: 2, unit: 63 },
      text: 'I can’t go as low as $50, but for two I can do $63 each, so $126 for both. Does that work for you?' } },
  { n: 2, name: 'Priya Shah', lang: 'en', country: 'SG', channel: 'whatsapp', handle: '6580000102', product: 3, phase: 'qualification',
    messages: [
      { dir: 'inbound', text: 'Hi, does the wrap dress come in black? I’m usually a size S.', ago: 18 },
    ],
    draft: { capability: 'recommend', ago: 17, quote: { qty: 1, unit: 96 },
      text: 'Hi Priya! Yes, the wrap dress comes in black, and S is in stock at $96. Shall I keep one aside for you?' } },
  { n: 3, name: 'Layla Haddad', lang: 'en', country: 'AE', channel: 'whatsapp', handle: '971500000103', product: 5, phase: 'qualification',
    messages: [
      { dir: 'inbound', text: 'Hello, which colours does the merino cardigan come in?', ago: 27 },
    ],
    draft: { capability: 'recommend', ago: 26, quote: { qty: 1, unit: 110 },
      text: 'Hi Layla! The merino cardigan comes in grey, cream and olive, at $110. Which colour do you like?' } },
  { n: 4, name: 'Sofia Martins', lang: 'en', country: 'PT', channel: 'email', handle: 'sofia.martins@example.com', product: 2, phase: 'confirmation',
    messages: [
      { dir: 'inbound', text: 'Hello, I would like to order the wide-leg trousers in navy, size 38.', ago: 190 },
      { dir: 'outbound', text: 'Thank you, Sofia. Navy in 38 is in stock at $84. I’ll send you a payment link as soon as it’s confirmed.', ago: 185 },
    ] },
  { n: 5, name: 'Daniel Okafor', lang: 'en', country: 'NG', channel: 'instagram', handle: '17841400000000105', product: 4, phase: 'warm_intake',
    messages: [
      { dir: 'inbound', text: 'Do you ship the silk scarf to Lagos?', ago: 75 },
      { dir: 'outbound', text: 'Hi Daniel, we do. Delivery to Lagos usually takes five to seven working days.', ago: 74 },
    ] },
  { n: 6, name: 'Chloe Tan', lang: 'en', country: 'MY', channel: 'instagram', handle: '17841400000000106', product: 1, phase: 'qualification',
    messages: [
      { dir: 'inbound', text: 'Can the linen shirt go in the washing machine?', ago: 130 },
      { dir: 'outbound', text: 'It can. A gentle 30° wash, inside out, then let it dry naturally.', ago: 129 },
    ] },
  { n: 7, name: 'Noor Khatib', lang: 'en', country: 'SA', channel: 'instagram', handle: '17841400000000107', product: 3, phase: 'commercial_discussion',
    messages: [
      { dir: 'inbound', text: 'Can I return the dress if the size isn’t right?', ago: 260 },
      { dir: 'outbound', text: 'Yes, you can return it within 30 days as long as it’s unworn, with the tags on.', ago: 258 },
    ] },
  { n: 8, name: 'Maya Rossi', lang: 'en', country: 'IT', channel: 'whatsapp', handle: '393000000108', product: 5, phase: 'closed',
    messages: [
      { dir: 'inbound', text: 'The cardigan arrived, it’s beautiful. Thank you!', ago: 1440 },
      { dir: 'outbound', text: 'That’s lovely to hear, Maya. Enjoy wearing it!', ago: 1438 },
    ] },
  { n: 9, name: 'James Lee', lang: 'en', country: 'US', channel: 'messenger', handle: '7300000000000109', product: 2, phase: 'warm_intake',
    messages: [
      { dir: 'inbound', text: 'What’s the inside leg on the wide-leg trousers?', ago: 320 },
      { dir: 'outbound', text: 'Hi James, the inside leg is 78 cm on every size. Happy to help with sizing.', ago: 318 },
    ] },
  { n: 10, name: 'Hannah Wright', lang: 'en', country: 'CA', channel: 'whatsapp', handle: '15550000110', product: 4, phase: 'warm_intake',
    messages: [
      { dir: 'inbound', text: 'Can you gift-wrap the silk scarf?', ago: 400 },
      { dir: 'outbound', text: 'We can. Gift wrap is free, and we can add a handwritten card.', ago: 398 },
    ] },
  { n: 11, name: 'Mia Becker', lang: 'en', country: 'DE', channel: 'tiktok', handle: 'tt-7000000111', product: 3, phase: 'confirmation',
    messages: [
      { dir: 'inbound', text: 'Saw the wrap dress in your video! Can I order one in size M?', ago: 95 },
      { dir: 'outbound', text: 'Hi Mia! Yes, the wrap dress in M is $96. I’ve put your order in, and a payment link is on its way.', ago: 94 },
    ] },
  { n: 12, name: 'Lucas Moreau', lang: 'en', country: 'FR', channel: 'telegram', handle: '512000000112', product: 4, phase: 'qualification',
    messages: [
      { dir: 'inbound', text: 'Is the silk scarf pure silk?', ago: 150 },
      { dir: 'outbound', text: 'It is: 100% mulberry silk, hand-rolled edges.', ago: 149 },
    ] },
  { n: 13, name: 'Aisha Bello', lang: 'en', country: 'GB', channel: 'web_chat', handle: 'web-000000113', product: 1, phase: 'warm_intake',
    messages: [
      { dir: 'inbound', text: 'Hi, how long does delivery to London take?', ago: 210 },
      { dir: 'outbound', text: 'Hi Aisha, delivery to London takes two to three working days.', ago: 209 },
    ] },
];

/**
 * THE BUSY SHOP (rule 171, the owner 2026-12-12: "make it like a big running business… pictures of products… stuff
 * going on, either supports or whatever"). Beside the thirteen customers the site's story names, about fifty more
 * write in over every channel: sizes, colours, delivery, a parcel that has not arrived, a return, an exchange, a
 * seam that came undone. Most were answered by Nomi; a few wait for the owner; many bought something.
 */
type Line = [Msg['dir'], string];
interface Exchange { product: number; lines: Line[]; phase: string; draft?: { capability: string; text: string }; bought?: number }
const EXCHANGES: Exchange[] = [
  { product: 6, phase: 'confirmation', bought: 2, lines: [
    ['inbound', 'Hi! Is the organic cotton tee true to size?'],
    ['outbound', 'Hi! It fits true to size with a relaxed cut. If you like it closer, go one size down. It’s $38.'],
    ['inbound', 'Great, I’ll take two in white, size M.'],
    ['outbound', 'Lovely! Two white tees in M, $76. Your order is in and a payment link is on its way.']] },
  { product: 7, phase: 'commercial_discussion', lines: [
    ['inbound', 'Does the denim jacket come in a lighter wash?'],
    ['outbound', 'It comes in mid blue and a light vintage wash, both $128.']] },
  { product: 12, phase: 'confirmation', bought: 1, lines: [
    ['inbound', 'Is the trench coat waterproof?'],
    ['outbound', 'It’s water-resistant cotton gabardine: fine in a shower, not a downpour. It’s $189.'],
    ['inbound', 'Perfect. Size 10 in camel please.'],
    ['outbound', 'Done! The camel trench in 10 is ordered. I’ve sent the payment link.']] },
  { product: 8, phase: 'qualification', lines: [
    ['inbound', 'What length is the pleated midi skirt?'],
    ['outbound', 'It falls to mid-calf: 78 cm from the waist on every size.']] },
  { product: 2, phase: 'closed', lines: [
    ['inbound', 'My order hasn’t arrived yet. It’s been a week.'],
    ['outbound', 'I’m sorry for the wait! Your parcel is with the courier and due tomorrow. Here is the tracking link.'],
    ['inbound', 'Got it, thanks!'],
    ['outbound', 'Enjoy it when it lands!']] },
  { product: 1, phase: 'closed', lines: [
    ['inbound', 'Can I exchange my linen shirt for a size L?'],
    ['outbound', 'Of course. Send it back unworn with the tags on and I’ll post the L as soon as it arrives.'],
    ['inbound', 'Thank you, sending it today.'],
    ['outbound', 'Perfect, I’ll look out for it and post the L the same day.']] },
  { product: 9, phase: 'confirmation', bought: 2, lines: [
    ['inbound', 'Do you have the ribbed beanie in rust?'],
    ['outbound', 'Yes, rust is in stock, $32.'],
    ['inbound', 'Two please, one for my sister!'],
    ['outbound', 'Two rust beanies, $64. All set, the payment link is in your messages.']] },
  { product: 10, phase: 'confirmation', bought: 1, lines: [
    ['inbound', 'Is the canvas tote big enough for a laptop?'],
    ['outbound', 'It fits a 15-inch laptop, with an inside pocket for your phone. It’s $46.'],
    ['inbound', 'Great, I’ll order one.'],
    ['outbound', 'Ordered! One canvas tote, $46. The payment link is on its way.']] },
  { product: 11, phase: 'qualification', lines: [
    ['inbound', 'What sizes does the leather belt come in?'],
    ['outbound', 'S, M and L: 80, 90 and 100 cm to the middle hole. It’s $54.']] },
  { product: 5, phase: 'confirmation', bought: 1, lines: [
    ['inbound', 'Is the merino cardigan itchy?'],
    ['outbound', 'Not at all: it’s extra-fine merino, soft enough to wear on bare skin.'],
    ['inbound', 'Lovely. Cream, size S please.'],
    ['outbound', 'The cream cardigan in S is ordered, $110. The payment link is on its way.']] },
  { product: 3, phase: 'confirmation', bought: 1, lines: [
    ['inbound', 'Can I get the wrap dress for a wedding next Saturday?'],
    ['outbound', 'Yes! Order today and express delivery gets it to you by Thursday.'],
    ['inbound', 'Brilliant, size M in black please.'],
    ['outbound', 'Done! The black wrap dress in M, $96, with express delivery. The payment link is in your messages.']] },
  { product: 4, phase: 'confirmation', bought: 1, lines: [
    ['inbound', 'Hi, I’d like the silk scarf as a gift. Can you add a card?'],
    ['outbound', 'Of course: gift wrap and a handwritten card are free. What should the card say?'],
    ['inbound', 'Happy birthday Mum, love Sam.'],
    ['outbound', 'Lovely. The card will say just that, and the scarf ships today: $42.']] },
  { product: 7, phase: 'closed', lines: [
    ['inbound', 'The jacket arrived and fits perfectly 🙌'],
    ['outbound', 'So glad! Thank you for letting us know.']] },
  { product: 6, phase: 'qualification', lines: [
    ['inbound', 'When will the tee be back in black?'],
    ['outbound', 'Black is back on the 20th. Shall I message you the day it lands?'],
    ['inbound', 'Yes please!'],
    ['outbound', 'Done. I’ll message you the day black is back.']] },
  { product: 12, phase: 'commercial_discussion', lines: [
    ['inbound', 'Is there any discount on the trench coat?']],
    draft: { capability: 'negotiate', text: 'The trench is $189, and right now it comes with free express delivery. Would you like me to put one aside for you?' } },
  { product: 2, phase: 'escalated', lines: [
    ['inbound', 'The seam on my trousers came undone after one wash. I want a refund.'],
    ['outbound', 'I’m so sorry. Could you send a photo of the seam? Maren will look at it personally today.'],
    ['inbound', 'Sent the photo just now.']] },
  { product: 8, phase: 'qualification', lines: [
    ['inbound', 'Do you ship to Australia?']],
    draft: { capability: 'recommend', text: 'We do! Delivery to Australia takes 6 to 9 working days and is free over $150.' } },
];

const NAMES: [string, string, Channel, Lang][] = [
  ['Olivia Brown', 'US', 'instagram', 'en'], ['Sophie Turner', 'GB', 'instagram', 'en'], ['Grace Liu', 'CA', 'whatsapp', 'en'],
  ['Hannah Kim', 'US', 'messenger', 'en'], ['Zara Ahmed', 'AE', 'whatsapp', 'en'], ['Jessica Moore', 'AU', 'instagram', 'en'],
  ['Amara Nwosu', 'NG', 'whatsapp', 'en'], ['Isabel García', 'ES', 'instagram', 'en'], ['Freya Jensen', 'DK', 'email', 'en'],
  ['Ruby Evans', 'GB', 'tiktok', 'en'], ['Lina Haddad', 'LB', 'whatsapp', 'ar'], ['Mei Chen', 'SG', 'whatsapp', 'zh'],
  ['Ava Thompson', 'NZ', 'instagram', 'en'], ['Nadia Rahman', 'MY', 'messenger', 'en'], ['Charlotte Dubois', 'BE', 'email', 'en'],
  ['Emily Walsh', 'IE', 'instagram', 'en'], ['Yasmin Farouk', 'EG', 'whatsapp', 'en'], ['Tara Singh', 'IN', 'instagram', 'en'],
  ['Elena Petrova', 'BG', 'telegram', 'en'], ['Kate Morgan', 'US', 'tiktok', 'en'], ['Leah Cohen', 'US', 'instagram', 'en'],
  ['Sara Lindqvist', 'SE', 'email', 'en'], ['Julia Novak', 'CZ', 'messenger', 'en'], ['Hana Yusuf', 'KE', 'whatsapp', 'en'],
  ['Chloe Bennett', 'GB', 'instagram', 'en'], ['Wen Zhou', 'HK', 'whatsapp', 'zh'], ['Mariam Saleh', 'QA', 'instagram', 'ar'],
  ['Lucy Foster', 'GB', 'tiktok', 'en'], ['Anna Schmidt', 'AT', 'email', 'en'], ['Ella Murphy', 'IE', 'messenger', 'en'],
  ['Naomi Ellis', 'US', 'instagram', 'en'], ['Rosa Costa', 'BR', 'whatsapp', 'en'], ['Ines Ferreira', 'PT', 'instagram', 'en'],
  ['Maya Patel', 'GB', 'whatsapp', 'en'], ['Clara Weber', 'CH', 'email', 'en'], ['Iris Bakker', 'NL', 'instagram', 'en'],
  ['Fatima Zahra', 'MA', 'whatsapp', 'ar'], ['Holly Price', 'US', 'tiktok', 'en'], ['Nina Rossi', 'IT', 'instagram', 'en'],
  ['Jade Martin', 'FR', 'messenger', 'en'], ['Alice Wong', 'AU', 'instagram', 'en'], ['Bella Nguyen', 'VN', 'web_chat', 'en'],
  ['Thandi Dlamini', 'ZA', 'whatsapp', 'en'], ['Megan Price', 'US', 'instagram', 'en'], ['Eva Horvat', 'HR', 'telegram', 'en'],
  ['Daisy Cooper', 'GB', 'tiktok', 'en'], ['Laura Klein', 'DE', 'instagram', 'en'], ['Sienna Reid', 'GB', 'whatsapp', 'en'],
];

/** When generated customer i last wrote, in minutes ago: ten today, twelve yesterday, the rest over three weeks. */
const lastAgeOf = (i: number): number =>
  i < 10 ? 20 + i * 52
  : i < 22 ? 1440 + (i - 10) * 75
  : Math.round((2.2 + (i - 22) * 0.7) * 1440);

const handleOf = (ch: Channel, n: number, name: string): string =>
  ch === 'whatsapp' ? `4479${String(10000000 + n).slice(-8)}`
  : ch === 'email' ? `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`
  : ch === 'instagram' ? `17841400000${String(n).padStart(6, '0')}`
  : ch === 'messenger' ? `73000000${String(n).padStart(8, '0')}`
  : ch === 'tiktok' ? `tt-70000${String(n).padStart(5, '0')}`
  : ch === 'telegram' ? `5120${String(n).padStart(8, '0')}` : `web-${String(n).padStart(9, '0')}`;

/** The generated customers, numbered from 100 so the story's thirteen keep their ids. */
const GENERATED: Customer[] = NAMES.map(([name, country, channel, lang], i) => {
  const n = 100 + i;
  const ex = EXCHANGES[(i + 10) % EXCHANGES.length]!;   // so two drafts and the complaint fall on today
  const last = lastAgeOf(i);
  // A draft waits only on today's customers; on an older one Nomi's answer went out long ago.
  const waits = ex.draft !== undefined && i < 10;
  const lines: Line[] = ex.draft && !waits ? [...ex.lines, ['outbound', ex.draft.text]] : ex.lines;
  const messages: Msg[] = lines.map(([dir, text], k) => ({ dir, text, ago: last + (lines.length - 1 - k) * 6 }));
  return {
    n, name, lang, country, channel, handle: handleOf(channel, n, name), product: ex.product, phase: ex.phase, messages,
    ...(waits ? { draft: { ...ex.draft!, ago: Math.max(1, last - 1) } } : {}),
    ...(ex.bought ? { bought: ex.bought } : {}),
  };
});

const esc = (s: string): string => s.replace(/'/g, "''");
const ago = (min: number): string => `now() - interval '${min} minutes'`;

/** Idempotent: every insert is guarded, so a second run changes nothing. */
export function siteDemoSql(): string {
  const out: string[] = [
    `-- site demo workspace (generated by src/demo/siteDemo.ts — do not hand-edit)`,
    `insert into businesses (id, name, timezone, default_language, engine, kind, product_category, currency, languages_served, owner_locale, channels_used) values`,
    `  ('${B}', '${esc(SITE_DEMO.name)}', '${SITE_DEMO.timezone}', 'en', 'service', 'brand', 'apparel', 'USD', '{en,zh,ar}', 'en', '{whatsapp,instagram,messenger,email}')`,
    `  on conflict (id) do nothing;`,
    `insert into people (id, business_id, name, is_owner) values ('${OWNER}', '${B}', '${esc(SITE_DEMO.owner)}', true) on conflict do nothing;`,
    `insert into assistants (id, business_id, name, role, is_default, tone, length, emoji) values`,
    `  ('${ASSISTANT}', '${B}', '${SITE_DEMO.assistant}', 'sales', true, 'warm', 'short', 'never') on conflict do nothing;`,
    `insert into onboarding_state (business_id, employee_name, assistant_named_at, products_imported, whatsapp_connected) values`,
    `  ('${B}', '${SITE_DEMO.assistant}', now() - interval '20 days', 5, true) on conflict (business_id) do nothing;`,
    `insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine) values`,
    `  ('${B}', 'whatsapp', 'SITE_DEMO_PNID', 'demo-no-secret', 'service') on conflict (channel, external_ref) do nothing;`,
  ];
  for (const kind of ['whatsapp', 'instagram', 'messenger', 'email'] as const) {
    out.push(
      `insert into channels (business_id, kind, status, display_phone, connected_at) values`,
      `  ('${B}', '${kind}', 'connected', ${kind === 'whatsapp' ? `'+44 7700 900123'` : 'null'}, now() - interval '20 days') on conflict (business_id, kind) do nothing;`,
    );
  }

  for (const p of PRODUCTS) {
    out.push(
      `insert into products (id, business_id, sku, name, category, unit, moq, price_usd_per_unit, currency) values`,
      `  ('${pid(p.n)}', '${B}', '${p.sku}', '${esc(p.name)}', 'apparel', 'item', null, ${p.price}, 'USD') on conflict (business_id, sku) do nothing;`,
      `insert into pricing_policy (business_id, product_id, floor_price_usd, currency, max_discount_pct, human_required_above_pct) values`,
      `  ('${B}', '${pid(p.n)}', ${p.floor}, 'USD', 15, 10) on conflict (business_id, product_id) do nothing;`,
      `insert into price_tiers (product_id, min_qty, unit_price_usd) values ('${pid(p.n)}', 1, ${p.price}) on conflict (product_id, min_qty) do nothing;`,
      ...(p.two ? [`insert into price_tiers (product_id, min_qty, unit_price_usd) values ('${pid(p.n)}', 2, ${p.two}) on conflict (product_id, min_qty) do nothing;`] : []),
    );
    for (const [alias, lang] of p.aliases) {
      out.push(`insert into product_aliases (product_id, alias, language, alias_type) values ('${pid(p.n)}', '${esc(alias)}', '${lang}', '${lang === 'en' ? 'common' : lang}') on conflict do nothing;`);
    }
  }

  for (const c of [...CUSTOMERS, ...GENERATED]) {
    const cid = id('c', c.n);
    const vid = id('e', c.n);
    const first = c.messages[0]!.ago;
    const last = c.messages.at(-1)!.ago;
    const lastIn = [...c.messages].reverse().find((m) => m.dir === 'inbound')!.ago;
    const isMail = c.channel === 'email';
    const isPhone = c.channel === 'whatsapp';
    out.push(
      `insert into clients (id, business_id, display_name, email, phone, country, preferred_language, created_at, last_seen_at) values`,
      `  ('${cid}', '${B}', '${esc(c.name)}', ${isMail ? `'${c.handle}'` : 'null'}, ${isPhone ? `'+${c.handle}'` : 'null'}, '${c.country}', '${c.lang}', ${ago(first + 60 * 24 * 60)}, ${ago(lastIn)}) on conflict (id) do nothing;`,
      `insert into client_channels (client_id, business_id, channel, channel_user_id, last_inbound_at) values`,
      `  ('${cid}', '${B}', '${c.channel}', '${c.handle}', ${ago(lastIn)}) on conflict (business_id, channel, channel_user_id) do nothing;`,
      `insert into conversations (id, business_id, client_id, channel, phase, is_active, assistant_id, ai_disclosed_at, ai_disclosure_delivered_at, created_at, updated_at) values`,
      `  ('${vid}', '${B}', '${cid}', '${c.channel}', '${c.phase}', ${c.phase !== 'closed'}, '${ASSISTANT}', ${ago(first)}, ${ago(first)}, ${ago(first)}, ${ago(last)}) on conflict (id) do nothing;`,
      `insert into conversation_state (conversation_id, phase, identified_product_id, product_confidence, turn_count, last_message_at) values`,
      `  ('${vid}', '${c.phase}', '${pid(c.product)}', 0.90, ${c.messages.length}, ${ago(last)}) on conflict (conversation_id) do nothing;`,
    );
    let k = 0;
    for (const m of c.messages) {
      const ext = `site-${c.n}-${k}`;
      if (m.dir === 'outbound') {
        const oid = id('9', c.n * 10 + k);
        out.push(
          `insert into outbound_messages (id, business_id, conversation_id, seq, body, status, origin, channel, created_at, sent_at) values`,
          `  ('${oid}', '${B}', '${vid}', ${k}, '${esc(m.text)}', 'sent', 'employee', '${c.channel}', ${ago(m.ago)}, ${ago(m.ago)}) on conflict (id) do nothing;`,
          `insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values`,
          `  ('${vid}', 'out:${oid}', 'outbound', 'text', '${esc(m.text)}', ${ago(m.ago)}) on conflict do nothing;`,
        );
      } else {
        out.push(
          `insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values`,
          `  ('${vid}', '${ext}', 'inbound', 'text', '${esc(m.text)}', ${ago(m.ago)}) on conflict do nothing;`,
        );
      }
      k += 1;
    }
    if (c.draft) {
      const qid = c.draft.quote ? id('7', c.n) : null;
      if (c.draft.quote && qid) {
        const q = c.draft.quote;
        out.push(
          `insert into quotes (id, business_id, conversation_id, product_id, quantity, inputs, unit_price_usd, discount_pct, total_usd, requires_human, applied_rules, engine_version, created_at, currency) values`,
          `  ('${qid}', '${B}', '${vid}', '${pid(c.product)}', ${q.qty}, '{"seed":"site-demo"}'::jsonb, ${q.unit}, 0, ${(q.qty * q.unit).toFixed(2)}, false, '{}', 'site-demo-seed', ${ago(c.draft.ago)}, 'USD') on conflict (id) do nothing;`,
        );
      }
      out.push(
        `insert into drafts (id, business_id, conversation_id, capability, draft_text, status, created_at, quote_id) values`,
        `  ('${id('8', c.n)}', '${B}', '${vid}', '${c.draft.capability}', '${esc(c.draft.text)}', 'pending', ${ago(c.draft.ago)}, ${qid ? `'${qid}'` : 'null'}) on conflict (id) do nothing;`,
      );
    }
  }

  // Their orders: what each generated customer bought, in the conversation they bought it in (one order per
  // conversation, 0003). The newest wait for payment, the rest of today's are paid, older ones shipped and paid.
  let ref = 1050;
  for (const c of GENERATED) {
    if (!c.bought) continue;
    const p = PRODUCTS.find((x) => x.n === c.product)!;
    const at = c.messages.at(-1)!.ago;
    const shipped = at > 600;
    const paid = at > 50;
    out.push(
      `insert into orders (id, order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, agreed_unit_price_usd, total_value_usd, currency, status, payment_status, payment_status_at, created_at, confirmed_at) values`,
      `  ('${id('6', c.n)}', 'HS-${ref++}', '${B}', '${id('c', c.n)}', '${id('e', c.n)}', '${pid(p.n)}', ${c.bought}, 'item', ${p.price}, ${(c.bought * p.price).toFixed(2)}, 'USD', '${shipped ? 'shipped' : 'confirmed'}', '${paid ? 'paid' : 'unpaid'}', ${ago(at)}, ${ago(at)}, ${ago(at)}) on conflict (id) do nothing;`,
      `update clients set total_orders = 1 where id = '${id('c', c.n)}' and coalesce(total_orders, 0) = 0;`,
    );
  }
  // Earlier purchases, each in a closed conversation of its own, so this month compares with a month and the
  // customers have a history: one a day or so over the six weeks before.
  let past = 1000;
  const everyone = [...CUSTOMERS, ...GENERATED];
  for (let k = 0; k < 40; k++) {
    const c = everyone[(k * 7) % everyone.length]!;
    const p = PRODUCTS[(k * 5) % PRODUCTS.length]!;
    const days = 44 - k;                                   // oldest first, so the numbers run with the dates
    const qty = k % 4 === 0 ? 2 : 1;
    const vid = id('e', 500 + k);
    const at = `(now() - interval '${days} days ${(k * 37) % 600} minutes')`;
    const said = `Of course! The ${p.name.toLowerCase()}${qty > 1 ? ', two of them' : ''}: $${(qty * p.price).toFixed(2)}. Your order is in and the payment link is on its way.`;
    out.push(
      `insert into conversations (id, business_id, client_id, channel, phase, is_active, assistant_id, created_at, updated_at) values`,
      `  ('${vid}', '${B}', '${id('c', c.n)}', '${c.channel}', 'closed', false, '${ASSISTANT}', ${at}, ${at}) on conflict (id) do nothing;`,
      `insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values`,
      `  ('${vid}', 'site-past-${k}', 'inbound', 'text', '${esc(`Hi! I’d like the ${p.name.toLowerCase()}${qty > 1 ? ', two please' : ''}.`)}', ${at}) on conflict do nothing;`,
      `insert into outbound_messages (id, business_id, conversation_id, seq, body, status, origin, channel, created_at, sent_at) values`,
      `  ('${id('9', 9000 + k)}', '${B}', '${vid}', 1, '${esc(said)}', 'sent', 'employee', '${c.channel}', ${at} + interval '2 minutes', ${at} + interval '2 minutes') on conflict (id) do nothing;`,
      `insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values`,
      `  ('${vid}', 'out:${id('9', 9000 + k)}', 'outbound', 'text', '${esc(said)}', ${at} + interval '2 minutes') on conflict do nothing;`,
      `insert into orders (id, order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, agreed_unit_price_usd, total_value_usd, currency, status, payment_status, payment_status_at, created_at, confirmed_at) values`,
      `  ('${id('6', 500 + k)}', 'HS-${++past}', '${B}', '${id('c', c.n)}', '${vid}', '${pid(p.n)}', ${qty}, 'item', ${p.price}, ${(qty * p.price).toFixed(2)}, 'USD', 'shipped', 'paid', ${at}, ${at}, ${at}) on conflict (id) do nothing;`,
    );
  }
  // A complaint handed to the owner.
  out.push(`update conversations set assigned_to = '${OWNER}', assigned_at = now() - interval '2 hours' where business_id = '${B}' and phase = 'escalated' and assigned_to is null;`);

  out.push(
    `insert into autonomy_policy (business_id, capability) select '${B}', c from (values ('greet'),('qualify'),('recommend'),('quote'),('negotiate'),('confirm_order'),('follow_up')) v(c) on conflict do nothing;`,
  );
  return out.join('\n');
}

/**
 * The product photos (tools/site-demo-photos/<sku>.jpg, drawn by tools/render-site-demo-photos.mjs), one statement
 * each with its bytes as hex. The token is fixed per product, so a re-run changes nothing.
 */
export function siteDemoPhotoSql(files: ReadonlyMap<string, Uint8Array>): string {
  const out: string[] = [];
  for (const p of PRODUCTS) {
    const bytes = files.get(`${p.sku}.jpg`);
    if (!bytes) continue;
    const token = `halden-site-demo-product-photo-${String(p.n).padStart(2, '0')}-jpg`;   // ≥ 32, as every token is
    out.push(
      `insert into product_images (id, product_id, url, is_primary, sort_order, token, media_type, bytes) values`,
      `  ('${id('5', p.n)}', '${pid(p.n)}', '/media/${token}', true, 0, '${token}', 'image/jpeg', decode('${Buffer.from(bytes).toString('hex')}', 'hex')) on conflict (id) do nothing;`,
    );
  }
  return out.join('\n');
}
