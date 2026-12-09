import { demoPhone } from './factory.js';

/**
 * THE DEMO, AS A BEAUTY BRAND (jury fix L1, 2026-12-01). Verbena Beauty: a made-up skincare and make-up brand that
 * sells on Instagram and WhatsApp, in English, at retail prices — the business Nomi is for (CLAUDE.md §0). It
 * replaces the export factory as what a local instance, every screenshot and the stranger sessions show; the factory
 * (`factory.ts`, `usability.ts`) stays as the second seed, for the wholesale kinds and for the tests built on it.
 *
 * What is in it, and why:
 *   - twelve products with retail prices in dollars, each with its shades or sizes (rule 69), no minimum and no
 *     days-to-ready (rule 24, 48), a price floor so each can be quoted, the names customers use (rule 30), and a
 *     drawn photo (`src/demo/photos/<sku>.jpg`, `tools/render-demo-photos.mjs`);
 *   - a brand (`kind = 'brand'`, cosmetics), so every page shows a shop's words and never a factory's;
 *   - sixty-eight conversations on Instagram and WhatsApp: shades, delivery, returns, ingredients, gifts, in English
 *     and a few in Spanish, French and Arabic — enough for a second page of the Inbox (the A9 case);
 *   - the usability script's cases: one conversation handed to the teammate and idle for weeks, a draft waiting for
 *     approval that carries nothing the guards would question (L2), an order and a regular customer, a reply
 *     approved yesterday, a complaint waiting for a person, a spam message and a customer nobody answered;
 *   - every reply SENT the way the product records a send (a sent `outbound_messages` row and its copy on the
 *     transcript), so Today, Results and the assistant's month count the same replies.
 *
 * Every id is fixed and every write is guarded, so re-seeding changes nothing. Times are relative to now() in SQL.
 * `beautySeedSql(ns)` re-issues the whole workspace under another namespace (the integration suite's own tenant).
 * Nothing here reaches production: the tools that lay it refuse any host but this machine, or are the demo's own.
 */

export const BEAUTY_NAMESPACE = 'bea70000';

/** The id with block `block` (two hex digits) and number n, in the beauty namespace. */
const uid = (block: string, n: number): string =>
  `${BEAUTY_NAMESPACE}-0000-4000-8000-00000000${block}${n.toString(16).padStart(2, '0')}`;

export const BEAUTY_BUSINESS = {
  id: `${BEAUTY_NAMESPACE}-0000-4000-8000-0000000000b1`,
  name: 'Verbena Beauty',
  assistantName: 'Lily',
  zone: 'America/New_York',
  country: 'US',
  currency: 'USD',
  website: 'https://verbenabeauty.example',
  description: 'Skincare and make-up made in small batches, sold on Instagram and WhatsApp. Shades for every skin tone.',
  location: 'Austin, Texas',
} as const;

const B = BEAUTY_BUSINESS.id;

export const BEAUTY_OWNER = { id: uid('c6', 1), name: 'Maya Collins' } as const;
export const BEAUTY_TEAMMATE = { id: uid('c6', 2), name: 'Jordan Reyes' } as const;
export const BEAUTY_ASSISTANT_ID = uid('cc', 1);

/** How a product's photo is drawn (tools/render-demo-photos.mjs). */
export type PhotoLook = {
  readonly shape: 'tube' | 'lipstick' | 'dropper' | 'jar' | 'pump' | 'wand' | 'stick' | 'set';
  readonly color: string; readonly backdrop: string;
  readonly note?: string; readonly clear?: boolean; readonly brush?: string;
};

export type BeautyProduct = {
  readonly id: string; readonly sku: string; readonly name: string;
  /** The short name on the drawn label. */
  readonly label: string;
  readonly category: string;
  /** The retail price, in dollars, and the lowest the owner allows. */
  readonly price: number; readonly floor: number;
  /** rule 69: [option name, values]. */
  readonly options: readonly (readonly [string, readonly string[]])[];
  /** What the product is, in the owner's words: the assistant's facts about it. */
  readonly facts: string;
  readonly aliases: readonly (readonly [string, string])[];   // [alias, language]
  readonly look: PhotoLook;
};

const P = (n: number, p: Omit<BeautyProduct, 'id'>): BeautyProduct => ({ id: uid('a1', n), ...p });

export const BEAUTY_PRODUCTS: readonly BeautyProduct[] = [
  P(1, { sku: 'VB-101', name: 'Dewy Skin Tint', label: 'Skin Tint', category: 'make-up', price: 34, floor: 30,
    options: [['Shade', ['Fair', 'Light', 'Light Medium', 'Medium', 'Tan', 'Deep']]],
    facts: 'A light, buildable tint with a dewy finish. 30 ml tube. Wear it alone or under concealer.',
    aliases: [['skin tint', 'en'], ['tinted moisturiser', 'en'], ['tinted moisturizer', 'en'], ['foundation', 'en'], ['base de maquillaje', 'es'], ['fond de teint', 'fr'], ['كريم أساس خفيف', 'ar']],
    look: { shape: 'tube', color: '#d9a982', backdrop: '#efe2d6', note: '30 ML' } }),
  P(2, { sku: 'VB-102', name: 'Velvet Matte Lipstick', label: 'Lipstick', category: 'make-up', price: 22, floor: 19,
    options: [['Shade', ['Rosewood', 'Brick', 'Mauve', 'Classic Red', 'Nude Pink']]],
    facts: 'A soft matte lipstick that does not dry the lips. 3.5 g.',
    aliases: [['lipstick', 'en'], ['matte lipstick', 'en'], ['lippie', 'en'], ['labial', 'es'], ['rouge à lèvres', 'fr'], ['أحمر شفاه', 'ar']],
    look: { shape: 'lipstick', color: '#9e4a4f', backdrop: '#f1dcd8' } }),
  P(3, { sku: 'VB-103', name: 'Glow Lip Oil', label: 'Lip Oil', category: 'make-up', price: 18, floor: 16,
    options: [['Shade', ['Clear', 'Peach', 'Berry']]],
    facts: 'A glossy lip oil that feels like a light balm, not sticky. 6 ml, with a soft applicator.',
    aliases: [['lip oil', 'en'], ['lip gloss', 'en'], ['aceite de labios', 'es'], ['huile à lèvres', 'fr'], ['زيت الشفاه', 'ar']],
    look: { shape: 'wand', color: '#c76d74', backdrop: '#f4e1dd', clear: true, brush: '#c76d74' } }),
  P(4, { sku: 'VB-201', name: 'Hydrating Hyaluronic Serum', label: 'Hyaluronic Serum', category: 'skincare', price: 38, floor: 34,
    options: [],
    facts: 'A water-light serum with hyaluronic acid and panthenol for dehydrated skin. 30 ml glass dropper bottle.',
    aliases: [['hyaluronic serum', 'en'], ['hydrating serum', 'en'], ['ha serum', 'en'], ['sérum hidratante', 'es'], ['sérum hydratant', 'fr'], ['سيروم الهيالورونيك', 'ar']],
    look: { shape: 'dropper', color: '#a9c4cf', backdrop: '#e3ecee', note: '30 ML' } }),
  P(5, { sku: 'VB-202', name: 'Vitamin C Brightening Serum', label: 'Vitamin C Serum', category: 'skincare', price: 42, floor: 38,
    options: [],
    facts: 'A brightening serum with 10% vitamin C. 30 ml amber dropper bottle. Use in the morning, before sunscreen.',
    aliases: [['vitamin c serum', 'en'], ['vit c', 'en'], ['brightening serum', 'en'], ['sérum vitamina c', 'es'], ['sérum à la vitamine c', 'fr'], ['سيروم فيتامين سي', 'ar']],
    look: { shape: 'dropper', color: '#d08a3e', backdrop: '#f3e6d4', note: '30 ML' } }),
  P(6, { sku: 'VB-203', name: 'Barrier Repair Moisturiser', label: 'Moisturiser', category: 'skincare', price: 36, floor: 32,
    options: [],
    facts: 'A rich, fragrance-free cream with ceramides and squalane. 50 ml jar. Ingredients: aqua, glycerin, squalane, ceramide NP, niacinamide, panthenol, cholesterol, xanthan gum, phenoxyethanol.',
    aliases: [['moisturiser', 'en'], ['moisturizer', 'en'], ['face cream', 'en'], ['barrier cream', 'en'], ['crema hidratante', 'es'], ['crème hydratante', 'fr'], ['مرطب', 'ar']],
    look: { shape: 'jar', color: '#f1ebe3', backdrop: '#e9e1d8' } }),
  P(7, { sku: 'VB-204', name: 'Gentle Gel Cleanser', label: 'Gel Cleanser', category: 'skincare', price: 24, floor: 21,
    options: [],
    facts: 'A low-foam gel cleanser for every skin type. 150 ml pump bottle.',
    aliases: [['cleanser', 'en'], ['face wash', 'en'], ['gel cleanser', 'en'], ['limpiador', 'es'], ['nettoyant', 'fr'], ['غسول الوجه', 'ar']],
    look: { shape: 'pump', color: '#cfdccb', backdrop: '#e6ece2', note: '150 ML' } }),
  P(8, { sku: 'VB-301', name: 'Cloud Blush Stick', label: 'Blush Stick', category: 'make-up', price: 26, floor: 23,
    options: [['Shade', ['Petal', 'Coral', 'Plum']]],
    facts: 'A cream blush in a stick that blends with the fingers. Petal is a cool soft pink, Coral a warm peach, Plum a deep berry.',
    aliases: [['blush', 'en'], ['blush stick', 'en'], ['cream blush', 'en'], ['rubor', 'es'], ['blush crème', 'fr'], ['أحمر خدود', 'ar']],
    look: { shape: 'stick', color: '#e08a7a', backdrop: '#f3e0da' } }),
  P(9, { sku: 'VB-302', name: 'Lengthening Mascara', label: 'Mascara', category: 'make-up', price: 24, floor: 21,
    options: [['Shade', ['Black', 'Brown-Black']]],
    facts: 'A lengthening mascara that washes off with warm water. 8 ml.',
    aliases: [['mascara', 'en'], ['máscara de pestañas', 'es'], ['mascara noir', 'fr'], ['ماسكارا', 'ar']],
    look: { shape: 'wand', color: '#2b2623', backdrop: '#e8e3df', brush: '#1b1817' } }),
  P(10, { sku: 'VB-303', name: 'Tinted Brow Gel', label: 'Brow Gel', category: 'make-up', price: 18, floor: 16,
    options: [['Shade', ['Clear', 'Taupe', 'Brunette']]],
    facts: 'A brow gel that holds brows in place all day. Taupe suits blonde and light brown brows, Brunette darker ones.',
    aliases: [['brow gel', 'en'], ['eyebrow gel', 'en'], ['gel de cejas', 'es'], ['gel sourcils', 'fr'], ['جل الحواجب', 'ar']],
    look: { shape: 'wand', color: '#8a6e5a', backdrop: '#ece3da', brush: '#6b5444' } }),
  P(11, { sku: 'VB-401', name: 'Overnight Lip Mask', label: 'Lip Mask', category: 'skincare', price: 20, floor: 18,
    options: [['Scent', ['Berry', 'Vanilla']]],
    facts: 'A thick balm for dry lips, worn overnight. 15 g jar.',
    aliases: [['lip mask', 'en'], ['lip balm', 'en'], ['sleeping mask', 'en'], ['mascarilla de labios', 'es'], ['masque lèvres', 'fr'], ['ماسك الشفاه', 'ar']],
    look: { shape: 'jar', color: '#d27b8c', backdrop: '#f4e0e3' } }),
  P(12, { sku: 'VB-501', name: 'The Routine Mini Set', label: 'Routine Set', category: 'skincare', price: 58, floor: 52,
    options: [],
    facts: 'The Gentle Gel Cleanser, the Hydrating Hyaluronic Serum and the Barrier Repair Moisturiser in travel sizes, in a gift box.',
    aliases: [['mini set', 'en'], ['skincare set', 'en'], ['gift set', 'en'], ['routine set', 'en'], ['set de regalo', 'es'], ['coffret', 'fr'], ['مجموعة العناية بالبشرة', 'ar']],
    look: { shape: 'set', color: '#e9e2d6', backdrop: '#efe7dd' } }),
];

const sku = (s: string): BeautyProduct => {
  const p = BEAUTY_PRODUCTS.find((x) => x.sku === s);
  if (!p) throw new Error(`beauty seed: no product ${s}`);
  return p;
};
const money = (n: number): string => `$${n.toFixed(2)}`;

/**
 * What the owner has said is true and may be said (claims_policy): returns and refunds, free shipping over $50,
 * and that every product is vegan and cruelty-free. Anything else a reply claims is held (rule 68).
 */
export const BEAUTY_CLAIMS: readonly (readonly [kind: string, key: string])[] = [
  ['guarantee', 'returns'], ['guarantee', 'refund'], ['shipping_method', 'free_shipping'],
  ['product_attribute', 'vegan'], ['product_attribute', 'cruelty_free'],
];

/** The shop's own answers, word for word (How you sell's business-level answers). */
export const BEAUTY_ANSWERS: readonly (readonly [label: string, content: string])[] = [
  ['Delivery', 'Orders leave within 1 business day. US delivery takes 3 to 5 business days; the UK, Canada and the UAE 6 to 10; Mexico 7 to 12. Shipping is free in the US on orders over $50.'],
  ['Returns', 'Unopened items can be returned within 30 days for a refund. Opened items cannot be returned, but write to us if something does not suit your skin.'],
  ['Payment', 'Card, Apple Pay and PayPal at checkout. Order from the link in our Instagram bio, or ask here and we send the link.'],
];

export type BeautyChannel = 'instagram' | 'whatsapp';
export type BeautyCustomer = {
  readonly id: string; readonly name: string; readonly country: string;
  readonly language: string; readonly channel: BeautyChannel;
  /** A phone number on WhatsApp, an Instagram account id on Instagram: unique in the workspace. */
  readonly handle: string;
};

// name · ISO country · dialling code · language
const RAW_CUSTOMERS: readonly (readonly [string, string, string, string])[] = [
  ['Chloe Bennett', 'US', '1', 'en'], ['Sophie Turner', 'GB', '44', 'en'], ['Ava Martinez', 'US', '1', 'en'],
  ['Hannah Kim', 'US', '1', 'en'], ['Olivia Brown', 'CA', '1', 'en'], ['Mia Johnson', 'US', '1', 'en'],
  ['Grace Liu', 'CA', '1', 'en'], ['Zara Ahmed', 'GB', '44', 'en'], ['Emily Clarke', 'IE', '353', 'en'],
  ['Isabella Rossi', 'US', '1', 'en'], ['Amara Okafor', 'NG', '234', 'en'], ['Lily Evans', 'GB', '44', 'en'],
  ['Valentina Ruiz', 'MX', '52', 'es'], ['Harper Wilson', 'AU', '61', 'en'], ['Naledi Mokoena', 'ZA', '27', 'en'],
  ['Ella Thompson', 'US', '1', 'en'], ['Amélie Laurent', 'CA', '1', 'fr'], ['Jasmine Patel', 'US', '1', 'en'],
  ['Ruby Walker', 'AU', '61', 'en'], ['Noura Al Mansoori', 'AE', '971', 'ar'], ['Madison Lee', 'US', '1', 'en'],
  ['Freya Morgan', 'GB', '44', 'en'], ['Camila Torres', 'US', '1', 'es'], ['Aisha Bello', 'NG', '234', 'en'],
  ['Charlotte King', 'US', '1', 'en'], ['Leah Cohen', 'US', '1', 'en'], ['Maya Singh', 'CA', '1', 'en'],
  ['Scarlett Hughes', 'GB', '44', 'en'], ['Nia Williams', 'US', '1', 'en'], ['Poppy Adams', 'GB', '44', 'en'],
  ['Evelyn Scott', 'US', '1', 'en'], ['Tanya Reddy', 'IN', '91', 'en'], ['Abigail Young', 'US', '1', 'en'],
  ['Sienna Ward', 'AU', '61', 'en'], ['Layla Haddad', 'AE', '971', 'ar'], ['Victoria Green', 'US', '1', 'en'],
  ['Imogen Price', 'GB', '44', 'en'], ['Bella Nguyen', 'US', '1', 'en'], ['Thandi Dlamini', 'ZA', '27', 'en'],
  ['Elena García', 'MX', '52', 'es'], ['Stella Baker', 'US', '1', 'en'], ['Daisy Cooper', 'GB', '44', 'en'],
  ['Kayla Brooks', 'US', '1', 'en'], ['Manon Dubois', 'CA', '1', 'fr'], ['Aaliyah Carter', 'US', '1', 'en'],
  ['Phoebe Hall', 'NZ', '64', 'en'], ['Riya Kapoor', 'IN', '91', 'en'], ['Savannah Reed', 'US', '1', 'en'],
  ['Erin Murphy', 'IE', '353', 'en'], ['Lucy Foster', 'GB', '44', 'en'], ['Naomi Ellis', 'US', '1', 'en'],
  ['Hailey Morris', 'US', '1', 'en'], ['Clara Schmidt', 'US', '1', 'en'], ['Rania Saleh', 'AE', '971', 'ar'],
  ['Joy Adeyemi', 'NG', '234', 'en'], ['Megan Price', 'US', '1', 'en'], ['Alice Turner', 'GB', '44', 'en'],
  ['Lucía Fernández', 'US', '1', 'es'], ['Brooke Fisher', 'US', '1', 'en'], ['Kiara Moore', 'US', '1', 'en'],
  // The usability script's cases, last so their indices are stable.
  ['Sarah Mitchell', 'US', '1', 'en'],      // 60 · handed to the teammate, replied, idle three weeks
  ['Emma Davis', 'US', '1', 'en'],          // 61 · a draft waits, written 25 minutes ago
  ['Priya Shah', 'US', '1', 'en'],          // 62 · an order today; a regular (two earlier orders)
  ['Jessica Moore', 'GB', '44', 'en'],      // 63 · a reply approved yesterday
  ['Rachel Green', 'US', '1', 'en'],        // 64 · a complaint: a leaking bottle
  ['growth.boost.agency', 'US', '1', 'en'], // 65 · spam
  ['Natalie Brooks', 'CA', '1', 'en'],      // 66 · nobody answered her
  ['Hana Yusuf', 'GB', '44', 'en'],         // 67 · plain, yesterday
];

/** Instagram for three customers in five, WhatsApp for the rest; the script's cases are fixed below. */
const FIXED_CHANNEL: Readonly<Record<number, BeautyChannel>> = {
  60: 'instagram', 61: 'instagram', 62: 'whatsapp', 63: 'instagram', 64: 'whatsapp', 65: 'instagram', 66: 'instagram', 67: 'whatsapp',
};
const channelOf = (i: number): BeautyChannel => FIXED_CHANNEL[i] ?? (i % 5 < 3 ? 'instagram' : 'whatsapp');
/** Thirteen digits, a unique three-digit tail (demoPhone moves the eight in between per namespace). */
const phoneOf = (dial: string, i: number): string => `${dial}7000000000`.slice(0, 10) + String(300 + i);
/** An Instagram-scoped account id: seventeen digits, unique per customer. */
const igOf = (i: number): string => `178414${String(50_000_000_000 + i * 7919).padStart(11, '0')}`;

export const BEAUTY_CUSTOMERS: readonly BeautyCustomer[] = RAW_CUSTOMERS.map(([name, country, dial, language], i) => {
  const channel = channelOf(i);
  return { id: uid('c1', i), name, country, language, channel, handle: channel === 'whatsapp' ? phoneOf(dial, i) : igOf(i) };
});

export type BeautyMessage = { readonly dir: 'inbound' | 'outbound'; readonly text: string; readonly ageMin: number };
export type BeautyKind = 'plain' | 'handed' | 'draft' | 'order' | 'approved' | 'complaint' | 'spam' | 'unanswered';
export type BeautyConversation = {
  readonly id: string; readonly kind: BeautyKind; readonly customer: BeautyCustomer;
  readonly product: BeautyProduct | null; readonly phase: string;
  /** Oldest first; `ageMin` is minutes before now(), so it descends. */
  readonly messages: readonly BeautyMessage[];
  /** A price given, dated to the reply that gave it. */
  readonly quoteAgeMin: number | null;
};

type Line = readonly [dir: 'inbound' | 'outbound', text: string];
type Exchange = { readonly sku: string; readonly lines: readonly Line[] };

/** One retail exchange each. {price} is the product's price. Replies say nothing the owner has not allowed. */
const EXCHANGES: readonly Exchange[] = [
  { sku: 'VB-101', lines: [
    ['inbound', 'Hi! Which shade of the skin tint would suit very fair skin with pink undertones?'],
    ['outbound', 'Hi! For very fair skin with pink undertones, Fair is the closest. It is {price} — would you like the link to order?'],
    ['inbound', 'Yes please!'],
    ['outbound', 'Here you go: the link is in our bio, and you choose Fair at checkout.']] },
  { sku: 'VB-102', lines: [
    ['inbound', 'How long does delivery take?'],
    ['outbound', 'Orders leave within 1 business day, and US delivery takes 3 to 5 business days. Is there a shade you have your eye on?'],
    ['inbound', 'Rosewood! How much is the lipstick?'],
    ['outbound', 'The Velvet Matte Lipstick in Rosewood is {price}.']] },
  { sku: 'VB-201', lines: [
    ['inbound', 'If the serum doesn’t suit my skin, can I send it back?'],
    ['outbound', 'Unopened items can be returned within 30 days for a refund. Tell me your skin type and I can help you choose.'],
    ['inbound', 'Combination, a bit dehydrated.'],
    ['outbound', 'Then the Hydrating Hyaluronic Serum is a good place to start. It is {price} for 30 ml.']] },
  { sku: 'VB-203', lines: [
    ['inbound', 'Does the Barrier Repair Moisturiser have fragrance in it?'],
    ['outbound', 'No, it is fragrance-free. I can paste the full ingredient list here if you like.'],
    ['inbound', 'Please do'],
    ['outbound', 'Aqua, glycerin, squalane, ceramide NP, niacinamide, panthenol, cholesterol, xanthan gum, phenoxyethanol.']] },
  { sku: 'VB-102', lines: [
    ['inbound', 'Are your lipsticks vegan?'],
    ['outbound', 'Yes, all our lipsticks are vegan and cruelty-free.'],
    ['inbound', 'Love that. Which nude would you pick for olive skin?'],
    ['outbound', 'Nude Pink is lovely on olive skin. It is {price}.']] },
  { sku: 'VB-501', lines: [
    ['inbound', 'I need a birthday gift for my sister, around $60'],
    ['outbound', 'The Routine Mini Set is {price}: our cleanser, serum and moisturiser in travel sizes, in a gift box.'],
    ['inbound', 'Perfect, can you add a note?'],
    ['outbound', 'Yes: write the note in the order comments at checkout and it goes in the box on a card.']] },
  { sku: 'VB-302', lines: [
    ['inbound', 'Is the mascara ok if I wear contact lenses?'],
    ['outbound', 'It washes off with warm water, which many people with lenses like, but I would still try it on one eye first. It is {price}, in Black or Brown-Black.'],
    ['inbound', 'Brown-Black please, how do I order?'],
    ['outbound', 'Tap the link in our bio and choose Brown-Black. 🖤']] },
  { sku: 'VB-301', lines: [
    ['inbound', 'What’s the difference between Petal and Coral in the blush stick?'],
    ['outbound', 'Petal is a soft cool pink; Coral is warmer, more peach. Both are {price}.'],
    ['inbound', 'Coral it is!']] },
  { sku: 'VB-102', lines: [
    ['inbound', 'Do you have a discount code?'],
    ['outbound', 'There is no code running right now, but US orders over $50 have free shipping.'],
    ['inbound', 'Ok thanks']] },
  { sku: 'VB-103', lines: [
    ['inbound', 'Is the lip oil sticky?'],
    ['outbound', 'Not sticky: it feels like a light balm with a glossy finish. It is {price}, in Clear, Peach or Berry.'],
    ['inbound', 'Berry looks gorgeous 😍']] },
  { sku: 'VB-204', lines: [
    ['inbound', 'Will the gel cleanser take off long-wear mascara?'],
    ['outbound', 'It takes off everyday make-up well; for long-wear mascara, an oil or a balm first works best. The cleanser is {price} for 150 ml.'],
    ['inbound', 'Good to know, thanks']] },
  { sku: 'VB-303', lines: [
    ['inbound', 'Which brow gel for blonde brows?'],
    ['outbound', 'Taupe is the one for blonde and light brown brows. It is {price}.'],
    ['inbound', 'Great, ordering now'],
    ['outbound', 'Lovely, thank you! ✨']] },
  { sku: 'VB-202', lines: [
    ['inbound', 'Do you ship to the UK?'],
    ['outbound', 'Yes, we ship to the UK. Delivery takes 6 to 10 business days.'],
    ['inbound', 'Ok, I’ll get the vitamin C serum then'],
    ['outbound', 'Wonderful! The Vitamin C Brightening Serum is {price}. Use it in the morning, before sunscreen.']] },
  { sku: 'VB-401', lines: [
    ['inbound', 'Which lip mask smells nicer, Berry or Vanilla?'],
    ['outbound', 'Most people pick Vanilla if they like a soft, sweet scent, and Berry if they like it fruity. Both are {price}.'],
    ['inbound', 'Vanilla 🤍']] },
];

/** The exchanges in Spanish, French and Arabic, for the customers who write in them. */
const IN_LANGUAGE: Readonly<Record<string, Exchange>> = {
  es: { sku: 'VB-102', lines: [
    ['inbound', 'Hola, ¿el labial Velvet Matte aguanta al comer?'],
    ['outbound', '¡Hola! Aguanta bastante, aunque después de comer conviene retocar el centro de los labios. Cuesta {price}.'],
    ['inbound', '¿Envían a México?'],
    ['outbound', 'Sí, enviamos a México; la entrega tarda de 7 a 12 días hábiles.']] },
  fr: { sku: 'VB-202', lines: [
    ['inbound', 'Bonjour, le sérum à la vitamine C convient-il aux peaux sensibles ?'],
    ['outbound', 'Bonjour ! Je conseille de l’essayer d’abord sur une petite zone. Il coûte {price}.'],
    ['inbound', 'Merci, je vais essayer.']] },
  ar: { sku: 'VB-203', lines: [
    ['inbound', 'مرحبا، كم سعر مرطب Barrier Repair؟'],
    ['outbound', 'أهلاً! سعره {price}، وهو خالٍ من العطور.'],
    ['inbound', 'هل يصل إلى دبي؟'],
    ['outbound', 'نعم، نشحن إلى الإمارات، ويستغرق التوصيل من 6 إلى 10 أيام عمل.']] },
};

/**
 * When the last message of plain conversation i was written, in minutes ago: six today, ten yesterday, the rest
 * over the past three weeks — all newer than the handed one (A9).
 */
const lastAgeOf = (i: number): number =>
  i < 6 ? 45 + i * 70
  : i < 16 ? 1500 + (i - 6) * 90
  : Math.round((2 + (i - 16) * 0.35) * 1440);

const HANDED = 60, DRAFT = 61, ORDER = 62, APPROVED = 63, COMPLAINT = 64, SPAM = 65, UNANSWERED = 66, YESTERDAY = 67;

function plainConversation(i: number, lastAge: number): BeautyConversation {
  const customer = BEAUTY_CUSTOMERS[i]!;
  const ex = IN_LANGUAGE[customer.language] ?? EXCHANGES[i % EXCHANGES.length]!;
  const product = sku(ex.sku);
  const fill = (s: string) => s.replaceAll('{price}', money(product.price));
  // Vary where the exchange stands: some stop after the first answer, most run to the end.
  const keep = i % 4 === 0 ? 2 : ex.lines.length;
  const used = ex.lines.slice(0, keep);
  const messages = used.map(([dir, text], k) => ({ dir, text: fill(text), ageMin: lastAge + (used.length - 1 - k) * 25 }));
  const priced = messages.findIndex((m) => m.dir === 'outbound' && m.text.includes(money(product.price)));
  return {
    id: uid('c2', i), kind: 'plain', customer, product,
    phase: keep <= 2 ? 'qualification' : 'commercial_discussion',
    messages,
    quoteAgeMin: priced >= 0 && i % 3 === 0 ? messages[priced]!.ageMin : null,
  };
}

/** The text of the draft that waits: a price and a shade, every figure the product's own, no claim at all (L2). */
export const BEAUTY_DRAFT_TEXT =
  `Hi Emma! The Dewy Skin Tint is ${money(sku('VB-101').price)}. For light skin with warm undertones, Light Medium is the closest of our shades. Would you like the link to order it?`;

function specials(): readonly BeautyConversation[] {
  const tint = sku('VB-101'), lipstick = sku('VB-102'), serum = sku('VB-201'), vitC = sku('VB-202'), mask = sku('VB-401');
  const c = (i: number) => BEAUTY_CUSTOMERS[i]!;
  return [
    // 60 · Handed to Jordan three weeks ago; Jordan's reply was the last word. The oldest conversation in the
    //      workspace, so the paged Inbox must rank it by who needs the owner, not by time (A9).
    { id: uid('c2', HANDED), kind: 'handed', customer: c(HANDED), product: lipstick, phase: 'commercial_discussion',
      messages: [
        { dir: 'inbound', text: 'Hi, I run a small salon in Denver. Could I buy 20 lipsticks for my clients at a better price?', ageMin: 30300 },
        { dir: 'outbound', text: 'Hi Sarah, thanks for thinking of us! I will check what we can do for 20 and come back to you this week.', ageMin: 30240 },
      ], quoteAgeMin: null },
    // 61 · She wrote 25 minutes ago; the reply is drafted and waits for the owner.
    { id: uid('c2', DRAFT), kind: 'draft', customer: c(DRAFT), product: tint, phase: 'commercial_discussion',
      messages: [
        { dir: 'inbound', text: 'Hi! I’m thinking of getting the Dewy Skin Tint. I have light skin with warm undertones — which shade would you pick, and how much is it?', ageMin: 25 },
      ], quoteAgeMin: 24 },
    // 62 · A regular orders again: two lipsticks, confirmed this morning.
    { id: uid('c2', ORDER), kind: 'order', customer: c(ORDER), product: lipstick, phase: 'confirmation',
      messages: [
        { dir: 'inbound', text: 'Hi! Could I order 2 Velvet Matte Lipsticks in Rosewood? One is a gift 🎁', ageMin: 300 },
        { dir: 'outbound', text: `Of course! That is 2 Velvet Matte Lipsticks in Rosewood, ${money(2 * lipstick.price)} in total. Same address as last time?`, ageMin: 296 },
        { dir: 'inbound', text: 'Yes, same address. Thank you!', ageMin: 280 },
        { dir: 'outbound', text: 'Your order is confirmed. You will get a message when it ships.', ageMin: 240 },
      ], quoteAgeMin: 296 },
    // 63 · A draft approved yesterday: the reply went out as written.
    { id: uid('c2', APPROVED), kind: 'approved', customer: c(APPROVED), product: vitC, phase: 'commercial_discussion',
      messages: [
        { dir: 'inbound', text: 'How much is the vitamin C serum, and when do I use it?', ageMin: 1520 },
        { dir: 'outbound', text: `The Vitamin C Brightening Serum is ${money(vitC.price)} for 30 ml. Use it in the morning, before sunscreen.`, ageMin: 1500 },
      ], quoteAgeMin: 1500 },
    // 64 · A complaint: a bottle arrived leaking. The assistant answered; her photo came after, and waits for the owner.
    { id: uid('c2', COMPLAINT), kind: 'complaint', customer: c(COMPLAINT), product: serum, phase: 'escalated',
      messages: [
        { dir: 'inbound', text: 'Hi, my parcel came today and the serum had leaked all over the box 😞', ageMin: 190 },
        { dir: 'outbound', text: 'I am so sorry! Could you send a photo of the bottle and your order number? Maya will sort this out with you.', ageMin: 186 },
        { dir: 'inbound', text: 'Here: order 1038. The cap was cracked.', ageMin: 170 },
      ], quoteAgeMin: null },
    // 65 · Spam, on Instagram. Nobody should answer it, and nothing is drafted.
    { id: uid('c2', SPAM), kind: 'spam', customer: c(SPAM), product: null, phase: 'warm_intake',
      messages: [
        { dir: 'inbound', text: 'Hi dear 💕 your page is amazing! We can grow you 10k real followers in 7 days. DM us for prices 🚀', ageMin: 55 },
      ], quoteAgeMin: null },
    // 66 · A question nobody answered, five hours ago.
    { id: uid('c2', UNANSWERED), kind: 'unanswered', customer: c(UNANSWERED), product: mask, phase: 'warm_intake',
      messages: [
        { dir: 'inbound', text: 'Do you ship to Canada? And is the lip mask ok for very dry lips?', ageMin: 300 },
      ], quoteAgeMin: null },
    plainConversation(YESTERDAY, 1560),
  ];
}

export const BEAUTY_CONVERSATIONS: readonly BeautyConversation[] = [
  ...Array.from({ length: HANDED }, (_, i) => plainConversation(i, lastAgeOf(i))),
  ...specials(),
];

export const BEAUTY_HANDED = BEAUTY_CONVERSATIONS[HANDED]!;
export const BEAUTY_DRAFT = BEAUTY_CONVERSATIONS[DRAFT]!;
export const BEAUTY_ORDER = BEAUTY_CONVERSATIONS[ORDER]!;
export const BEAUTY_APPROVED = BEAUTY_CONVERSATIONS[APPROVED]!;
const BEAUTY_COMPLAINT = BEAUTY_CONVERSATIONS[COMPLAINT]!;

/** The regular's two earlier orders, each in a conversation of its own that closed when it shipped. */
export const BEAUTY_REGULAR_PAST: readonly { readonly id: string; readonly orderId: string; readonly ageMin: number; readonly sku: string; readonly qty: number; readonly ref: string }[] = [
  { id: uid('c2', 0x70), orderId: uid('c5', 0x70), ageMin: 95 * 1440, sku: 'VB-203', qty: 1, ref: 'VB-1007' },
  { id: uid('c2', 0x71), orderId: uid('c5', 0x71), ageMin: 41 * 1440, sku: 'VB-501', qty: 1, ref: 'VB-1023' },
];
const ORDER_REF = 'VB-1042';
const ORDER_ADDRESS = '18 Laurel Lane, Austin, TX 78704, United States';

/** The sent row of the j-th reply of conversation i: one id block a reply, so every one is fixed. */
const sentId = (i: number, j: number): string => {
  if (j > 2) throw new Error(`beauty seed: conversation ${i} has more than three replies`);
  return uid(['c7', 'c8', 'c9'][j]!, i);
};

const esc = (s: string): string => s.replace(/'/g, "''");
const ago = (min: number): string => `now() - interval '${min} minutes'`;
/** The freshest conversation's lines are never before this workspace's midnight, so today always counts them. */
const TODAY_START = `(date_trunc('day', now() at time zone '${BEAUTY_BUSINESS.zone}') at time zone '${BEAUTY_BUSINESS.zone}')`;
const agoToday = (min: number, k: number): string => `greatest(${ago(min)}, ${TODAY_START} + interval '${k + 1} milliseconds')`;

/** The business id under a namespace, and any beauty id. */
export const beautyBusinessId = (namespace: string = BEAUTY_NAMESPACE): string => B.replaceAll(BEAUTY_NAMESPACE, namespace);
export const inBeautyNamespace = (id: string, namespace: string): string => id.replaceAll(BEAUTY_NAMESPACE, namespace);

/** A product photo's file name under `src/demo/photos/`. */
export const beautyPhotoFile = (p: BeautyProduct): string => `${p.sku}.jpg`;

/**
 * Idempotent SQL for the whole workspace: every insert is guarded, so a second run changes nothing. Photos are not
 * in it (they are bytes): `beautyPhotoSql` writes them, from the files, beside it.
 */
export function beautySeedSql(namespace: string = BEAUTY_NAMESPACE): string {
  const b = BEAUTY_BUSINESS;
  const out: string[] = [
    `-- the beauty demo (generated by src/demo/beauty.ts — do not hand-edit)`,
    `insert into businesses (id, name, timezone, default_language, owner_locale, engine, kind, product_category, country, currency, website, description, location, languages_served, channels_used, team_size) values`,
    `  ('${B}', '${esc(b.name)}', '${b.zone}', 'en', 'en', 'service', 'brand', 'cosmetics', '${b.country}', '${b.currency}', '${b.website}', '${esc(b.description)}', '${esc(b.location)}', array['en','es','fr','ar'], array['instagram','whatsapp'], '2-5')`,
    `  on conflict (id) do nothing;`,
    `insert into people (id, business_id, name, is_owner) values ('${BEAUTY_OWNER.id}', '${B}', '${esc(BEAUTY_OWNER.name)}', true) on conflict do nothing;`,
    `insert into people (id, business_id, name, is_owner) values ('${BEAUTY_TEAMMATE.id}', '${B}', '${esc(BEAUTY_TEAMMATE.name)}', false) on conflict do nothing;`,
    // The assistant, named and the name confirmed (rules 2 and 7).
    `insert into assistants (id, business_id, name, is_default) values ('${BEAUTY_ASSISTANT_ID}', '${B}', '${b.assistantName}', true) on conflict do nothing;`,
    `insert into onboarding_state (business_id, employee_name, products_imported, whatsapp_connected, assistant_named_at, signup_at) values`,
    `  ('${B}', '${b.assistantName}', ${BEAUTY_PRODUCTS.length}, true, now() - interval '40 days', now() - interval '45 days') on conflict do nothing;`,
    // Instagram and WhatsApp, connected (never to a real account: the credential names nothing that exists).
    `insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine) values`,
    `  ('${B}', 'whatsapp', 'DEMO_${BEAUTY_NAMESPACE}_WA', 'demo-no-secret', 'service'),`,
    `  ('${B}', 'instagram', 'DEMO_${BEAUTY_NAMESPACE}_IG', 'demo-no-secret', 'service') on conflict (channel, external_ref) do nothing;`,
    `insert into channels (business_id, kind, status, display_phone, connected_at) values`,
    `  ('${B}', 'whatsapp', 'connected', '+1 555 0142', now() - interval '40 days'),`,
    `  ('${B}', 'instagram', 'connected', null, now() - interval '40 days') on conflict (business_id, kind) do nothing;`,
  ];

  for (const [kind, key] of BEAUTY_CLAIMS) {
    out.push(`insert into claims_policy (business_id, kind, claim_key, allowed, detail) values ('${B}', '${kind}', '${key}', true, '{}'::jsonb) on conflict (business_id, kind, claim_key) do nothing;`);
  }
  BEAUTY_ANSWERS.forEach(([label, content], n) => {
    out.push(
      `insert into product_knowledge (id, business_id, product_id, kind, label, content, source_language, source, status) values`,
      `  ('${uid('cb', n)}', '${B}', null, 'faq', '${esc(label)}', '${esc(content)}', 'en', 'owner_confirmed', 'active') on conflict (id) do nothing;`,
    );
  });

  BEAUTY_PRODUCTS.forEach((p, n) => {
    const options = JSON.stringify(p.options.map(([name, values]) => ({ name, values })));
    out.push(
      `insert into products (id, business_id, sku, name, category, unit, moq, price_usd_per_unit, currency, options, description) values`,
      `  ('${p.id}', '${B}', '${p.sku}', '${esc(p.name)}', '${p.category}', 'item', null, ${p.price}, 'USD', '${esc(options)}'::jsonb, '${esc(p.facts)}')`,
      `  on conflict (business_id, sku) do nothing;`,
      `insert into price_tiers (product_id, min_qty, unit_price_usd, currency) values ('${p.id}', 1, ${p.price}, 'USD') on conflict (product_id, min_qty) do nothing;`,
      `insert into pricing_policy (business_id, product_id, floor_price_usd, currency, max_discount_pct, human_required_above_pct) values`,
      `  ('${B}', '${p.id}', ${p.floor}, 'USD', 10, 5) on conflict (business_id, product_id) do nothing;`,
      `insert into product_knowledge (id, business_id, product_id, kind, label, content, source_language, source, status) values`,
      `  ('${uid('cb', 0x40 + n)}', '${B}', '${p.id}', 'specification', 'About it', '${esc(p.facts)}', 'en', 'owner_confirmed', 'active') on conflict (id) do nothing;`,
    );
    for (const [alias, lang] of [[p.name, 'en'] as const, ...p.aliases]) {
      out.push(`insert into product_aliases (product_id, alias, language, alias_type) select '${p.id}', '${esc(alias)}', '${lang}', '${lang === 'en' ? 'common' : lang}' where not exists (select 1 from product_aliases where product_id = '${p.id}' and alias = '${esc(alias)}');`);
    }
  });

  for (const cu of BEAUTY_CUSTOMERS) {
    const conv = BEAUTY_CONVERSATIONS.find((c) => c.customer.id === cu.id)!;
    const lastIn = [...conv.messages].reverse().find((m) => m.dir === 'inbound')?.ageMin ?? 60;
    const regular = cu.id === BEAUTY_ORDER.customer.id;
    const firstIn = regular ? BEAUTY_REGULAR_PAST[0]!.ageMin + 30 : conv.messages[0]!.ageMin;
    const phone = cu.channel === 'whatsapp' ? `'${cu.handle}'` : 'null';
    out.push(
      `insert into clients (id, business_id, display_name, phone, country, preferred_language, total_orders, created_at, last_seen_at) values`,
      `  ('${cu.id}', '${B}', '${esc(cu.name)}', ${phone}, '${cu.country}', '${cu.language}', ${regular ? 1 + BEAUTY_REGULAR_PAST.length : 0}, ${ago(firstIn)}, ${ago(lastIn)}) on conflict (id) do nothing;`,
      `insert into client_channels (client_id, channel, channel_user_id, last_inbound_at) values`,
      `  ('${cu.id}', '${cu.channel}', '${cu.handle}', ${ago(lastIn)}) on conflict (business_id, channel, channel_user_id) do nothing;`,
    );
  }

  for (const [ci, c] of BEAUTY_CONVERSATIONS.entries()) {
    const first = c.messages[0]!.ageMin;
    const last = c.messages.at(-1)!.ageMin;
    const handed = c.kind === 'handed';
    // The complaint waits for a person (the assistant's hand-off: `unclaimed`, WAITING_HUMAN_AGENT).
    const holder = handed ? `'${BEAUTY_TEAMMATE.id}'` : c.kind === 'complaint' ? `'unclaimed'` : 'null';
    const heldAt = handed ? ago(last) : c.kind === 'complaint' ? ago(c.messages[1]!.ageMin) : 'null';
    out.push(
      `insert into conversations (id, business_id, client_id, channel, phase, is_active, assigned_to, assigned_at, created_at, updated_at) values`,
      `  ('${c.id}', '${B}', '${c.customer.id}', '${c.customer.channel}', '${c.phase}', true, ${holder}, ${heldAt}, ${ago(first)}, ${ago(last)})`,
      `  on conflict (id) do nothing;`,
      `insert into conversation_state (conversation_id, phase, identified_product_id, product_confidence, turn_count, last_message_at) values`,
      `  ('${c.id}', '${c.phase}', ${c.product ? `'${c.product.id}'` : 'null'}, ${c.product ? '0.90' : '0.00'}, ${c.messages.length}, ${ago(last)})`,
      `  on conflict (conversation_id) do nothing;`,
    );
    const freshest = ci === 0;
    let replies = 0;
    c.messages.forEach((m, k) => {
      const at = freshest ? agoToday(m.ageMin, k) : ago(m.ageMin);
      const sent = m.dir === 'outbound' ? sentId(ci, replies++) : null;
      if (sent) {
        out.push(
          `insert into outbound_messages (id, business_id, conversation_id, seq, body, status, origin, channel, created_at, sent_at) values`,
          `  ('${sent}', '${B}', '${c.id}', ${k}, '${esc(m.text)}', 'sent', '${handed ? 'owner' : 'employee'}', '${c.customer.channel}', ${at}, ${at})`,
          `  on conflict (id) do nothing;`,
        );
        // Jury K (Reports): a plain conversation's replies went out alone, on the record the way the turn writes it
        // (`auto_sent`), so "answered by the assistant alone" is not 0 in the demo.
        if (c.kind === 'plain') out.push(
          `insert into conversation_events (business_id, conversation_id, type, payload, created_at)`,
          `  select '${B}', '${c.id}', 'auto_sent', '${esc(JSON.stringify({ capability: 'recommend', outboundId: sent, body: m.text }))}'::jsonb, ${at}`,
          `  where not exists (select 1 from conversation_events where conversation_id = '${c.id}' and type = 'auto_sent' and payload->>'outboundId' = '${sent}');`,
        );
      }
      out.push(
        `insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values`,
        `  ('${c.id}', '${sent ? `out:${sent}` : `beauty-${c.id.slice(-4)}-${k}`}', '${m.dir}', 'text', '${esc(m.text)}', ${at})`,
        `  on conflict do nothing;`,
      );
    });
    if (c.quoteAgeMin !== null && c.product) {
      const qty = c.kind === 'order' ? 2 : 1;
      out.push(
        `insert into quotes (id, business_id, conversation_id, product_id, quantity, inputs, unit_price_usd, discount_pct, total_usd, requires_human, applied_rules, engine_version, currency, created_at) values`,
        `  ('${uid('c4', ci)}', '${B}', '${c.id}', '${c.product.id}', ${qty}, '{"seed":"beauty"}'::jsonb, ${c.product.price}, 0, ${(qty * c.product.price).toFixed(2)}, false, '{}', 'beauty-seed', 'USD', ${ago(c.quoteAgeMin)})`,
        `  on conflict (id) do nothing;`,
      );
    }
  }

  // 60 · the hand-off, on the record the way `handTo` writes it.
  out.push(
    `insert into conversation_events (business_id, conversation_id, type, payload, created_at)`,
    `  select '${B}', '${BEAUTY_HANDED.id}', 'handed_to', '{"actor":"${BEAUTY_OWNER.id}","to":"${BEAUTY_TEAMMATE.id}"}'::jsonb, ${ago(30250)}`,
    `  where not exists (select 1 from conversation_events where conversation_id = '${BEAUTY_HANDED.id}' and type = 'handed_to');`,
  );

  // 60b · the complaint: the assistant handed it over (the reason, as `received.ts` writes it).
  out.push(
    `insert into conversation_events (business_id, conversation_id, type, payload, created_at)`,
    `  select '${B}', '${BEAUTY_COMPLAINT.id}', 'handoff', '{"reason":"complaint"}'::jsonb, ${ago(BEAUTY_COMPLAINT.messages[1]!.ageMin)}`,
    `  where not exists (select 1 from conversation_events where conversation_id = '${BEAUTY_COMPLAINT.id}' and type = 'handoff');`,
  );

  // 61 · the draft that waits.
  out.push(
    `insert into drafts (id, business_id, conversation_id, capability, draft_text, status, quote_id, created_at) values`,
    `  ('${uid('c3', DRAFT)}', '${B}', '${BEAUTY_DRAFT.id}', 'quote', '${esc(BEAUTY_DRAFT_TEXT)}', 'pending', '${uid('c4', DRAFT)}', ${ago(24)})`,
    `  on conflict (id) do nothing;`,
  );

  // 62 · the order, confirmed this morning, and the regular's two earlier ones, shipped, each in a conversation of
  //      its own (one open order per conversation, 0003). No `order_updates` rows: that log has one writer.
  const lipstick = sku('VB-102');
  out.push(
    `insert into orders (id, order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, agreed_unit_price_usd, total_value_usd, currency, status, shipping_address, quote_id, created_at, confirmed_at) values`,
    `  ('${uid('c5', ORDER)}', '${ORDER_REF}', '${B}', '${BEAUTY_ORDER.customer.id}', '${BEAUTY_ORDER.id}', '${lipstick.id}', 2, 'item', ${lipstick.price}, ${(2 * lipstick.price).toFixed(2)}, 'USD', 'confirmed', '${esc(ORDER_ADDRESS)}', '${uid('c4', ORDER)}', ${ago(240)}, ${ago(240)})`,
    `  on conflict (id) do nothing;`,
  );
  BEAUTY_REGULAR_PAST.forEach((p, n) => {
    const product = sku(p.sku);
    const asked = `Hi! Could I order the ${product.name} please? Same address as before.`;
    const said = `Of course! The ${product.name} is ${money(product.price)}. Your order is confirmed; you will get a message when it ships.`;
    const sent = sentId(BEAUTY_CONVERSATIONS.length + n, 0);
    out.push(
      `insert into conversations (id, business_id, client_id, channel, phase, is_active, created_at, updated_at) values`,
      `  ('${p.id}', '${B}', '${BEAUTY_ORDER.customer.id}', 'whatsapp', 'confirmation', false, ${ago(p.ageMin + 30)}, ${ago(p.ageMin - 5 * 1440)})`,
      `  on conflict (id) do nothing;`,
      `insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values`,
      `  ('${p.id}', 'beauty-${p.id.slice(-4)}-0', 'inbound', 'text', '${esc(asked)}', ${ago(p.ageMin + 30)})`,
      `  on conflict do nothing;`,
      `insert into outbound_messages (id, business_id, conversation_id, seq, body, status, origin, channel, created_at, sent_at) values`,
      `  ('${sent}', '${B}', '${p.id}', 1, '${esc(said)}', 'sent', 'employee', 'whatsapp', ${ago(p.ageMin)}, ${ago(p.ageMin)})`,
      `  on conflict (id) do nothing;`,
      `insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values`,
      `  ('${p.id}', 'out:${sent}', 'outbound', 'text', '${esc(said)}', ${ago(p.ageMin)})`,
      `  on conflict do nothing;`,
      `insert into orders (id, order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, agreed_unit_price_usd, total_value_usd, currency, status, shipping_address, created_at, confirmed_at) values`,
      `  ('${p.orderId}', '${p.ref}', '${B}', '${BEAUTY_ORDER.customer.id}', '${p.id}', '${product.id}', ${p.qty}, 'item', ${product.price}, ${(p.qty * product.price).toFixed(2)}, 'USD', 'shipped', '${esc(ORDER_ADDRESS)}', ${ago(p.ageMin)}, ${ago(p.ageMin)})`,
      `  on conflict (id) do nothing;`,
    );
  });

  // 63 · the draft approved yesterday — what Results counts as handled.
  const sentYesterday = BEAUTY_APPROVED.messages[1]!;
  out.push(
    `insert into drafts (id, business_id, conversation_id, capability, draft_text, status, sent_text, decided_at, created_at) values`,
    `  ('${uid('c3', APPROVED)}', '${B}', '${BEAUTY_APPROVED.id}', 'quote', '${esc(sentYesterday.text)}', 'approved', '${esc(sentYesterday.text)}', ${ago(sentYesterday.ageMin)}, ${ago(sentYesterday.ageMin + 10)})`,
    `  on conflict (id) do nothing;`,
  );

  out.push(
    `insert into autonomy_policy (business_id, capability) select '${B}', c from (values ('greet'),('qualify'),('recommend'),('quote'),('negotiate'),('confirm_order'),('follow_up')) v(c) on conflict do nothing;`,
  );

  const sql = out.join('\n');
  if (namespace === BEAUTY_NAMESPACE) return sql;
  let out2 = sql.replaceAll(BEAUTY_NAMESPACE, namespace);
  for (const cu of BEAUTY_CUSTOMERS) if (cu.channel === 'whatsapp') out2 = out2.replaceAll(cu.handle, demoPhone(cu.handle, namespace));
  return out2;
}

/**
 * The photos, one statement each with its bytes as hex: `files` maps a product's file name to its bytes (the tool
 * reads `src/demo/photos/`). The token is fixed per product, so the address is stable and a re-run changes nothing.
 */
export function beautyPhotoSql(files: ReadonlyMap<string, Uint8Array>, namespace: string = BEAUTY_NAMESPACE): string {
  const out: string[] = [];
  BEAUTY_PRODUCTS.forEach((p, n) => {
    const bytes = files.get(beautyPhotoFile(p));
    if (!bytes) return;
    const token = `demo-${namespace}-product-photo-${n.toString(16).padStart(2, '0')}-jpg`;   // ≥ 32, as every token is
    out.push(
      `insert into product_images (id, product_id, url, is_primary, sort_order, token, media_type, bytes) values`,
      `  ('${inBeautyNamespace(uid('ca', n), namespace)}', '${inBeautyNamespace(p.id, namespace)}', '/media/${token}', true, 0, '${token}', 'image/jpeg', decode('${Buffer.from(bytes).toString('hex')}', 'hex'))`,
      `  on conflict (id) do nothing;`,
    );
  });
  return out.join('\n');
}

export type BeautyCheck = { readonly key: string; readonly en: string; readonly sql: string };

/**
 * The usability script's list, as SQL (docs/operations/USABILITY-SCRIPT.md "Before the session"). Each statement returns one
 * row with a boolean `ok`. The installation-wide lines (a plan to show, five invitations) are the usability tool's
 * own writes and are checked there.
 */
export function beautyChecks(namespace: string = BEAUTY_NAMESPACE): readonly BeautyCheck[] {
  const bid = beautyBusinessId(namespace);
  const handed = inBeautyNamespace(BEAUTY_HANDED.id, namespace);
  const lastAt = (conv: string) => `(select max(m.sent_at) from messages m where m.conversation_id = ${conv})`;
  return [
    { key: 'brand', en: 'a beauty brand: retail, cosmetics, no minimum and no days-to-ready on any product',
      sql: `select (select kind = 'brand' and product_category = 'cosmetics' from businesses where id = '${bid}')
               and not exists (select 1 from products where business_id = '${bid}' and (moq is not null or lead_time_days is not null or unit <> 'item')) as ok` },
    { key: 'sixty', en: '60+ conversations, on Instagram and WhatsApp',
      sql: `select count(*) >= 60 and count(*) filter (where channel = 'instagram') > 0 and count(*) filter (where channel = 'whatsapp') > 0 as ok
              from conversations where business_id = '${bid}'` },
    { key: 'handed', en: 'one handed to the teammate, replied to, idle a week or more',
      sql: `select exists (
              select 1 from conversations c
              join people p on p.id::text = c.assigned_to
             where c.business_id = '${bid}' and c.is_active and not p.is_owner and p.archived_at is null
               and (select m.direction from messages m where m.conversation_id = c.id order by m.sent_at desc limit 1) = 'outbound'
               and ${lastAt('c.id')} < now() - interval '7 days') as ok` },
    { key: 'window', en: 'that conversation is older than fifty others (the A9 case)',
      sql: `select (select count(*) from conversations c2
                    where c2.business_id = '${bid}' and c2.id <> '${handed}'
                      and ${lastAt('c2.id')} > ${lastAt(`'${handed}'`)}) >= 50 as ok` },
    { key: 'draft', en: 'a draft waiting for approval',
      sql: `select exists (select 1 from drafts where business_id = '${bid}' and status = 'pending') as ok` },
    { key: 'catalogue', en: 'a catalogue: ten products or more, each with a price, a floor and a photo',
      sql: `select count(*) >= 10 and bool_and(p.price_usd_per_unit is not null
                 and exists (select 1 from pricing_policy f where f.product_id = p.id)
                 and exists (select 1 from product_images i where i.product_id = p.id and i.bytes is not null)) as ok
              from products p where p.business_id = '${bid}' and p.is_active` },
    { key: 'unanswered', en: 'a customer nobody answered, and a spam message',
      sql: `select count(*) >= 2 as ok from conversations c
             where c.business_id = '${bid}'
               and not exists (select 1 from messages m where m.conversation_id = c.id and m.direction = 'outbound')
               and not exists (select 1 from drafts d where d.conversation_id = c.id)` },
    // Room for one more is the plan's (installation-wide, read by the usability tool, which wrote it).
    { key: 'teammate', en: 'a teammate already on the team',
      sql: `select (select count(*) from people where business_id = '${bid}' and not is_owner and archived_at is null) >= 1 as ok` },
    { key: 'yesterday', en: 'activity yesterday',
      sql: `select exists (select 1 from messages m join conversations c on c.id = m.conversation_id
                           where c.business_id = '${bid}'
                             and m.sent_at < now() - interval '20 hours' and m.sent_at > now() - interval '48 hours') as ok` },
  ];
}
