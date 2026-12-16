/**
 * Rule 204 — Halden Studio's whole catalogue: the twelve pieces the site demo already sells, each given its words,
 * sizes and colours, and the rest of the range (twenty-eight more). Photos are read from tools/showcase/photos/halden/
 * (<sku>.jpg); a piece without one keeps the drawn photo, or none.
 */
const NS = '5d0e0000';
const id = (kind: string, n: number): string => `${NS}-0000-4000-8000-${kind}${String(n).padStart(12 - kind.length, '0')}`;
const B = id('b', 1);
const esc = (s: string): string => s.replace(/'/g, "''");

const SIZES = 'Size: XS, S, M, L, XL';
const ONE = 'Size: One size';
/** Words and options for the twelve pieces of the site demo (by product number). */
const FIRST: Record<number, [string, string]> = {
  1: ['Relaxed linen shirt in washed European linen, with a soft camp collar and mother-of-pearl buttons.', `${SIZES} · Colour: sand, white, sage`],
  2: ['High-waisted wide-leg trousers in a fluid wool blend, pressed front pleats, side pockets.', 'Size: 34, 36, 38, 40, 42 · Colour: navy, black, camel'],
  3: ['Midi wrap dress in heavy crepe, tie waist and three-quarter sleeves.', `${SIZES} · Colour: black, rust`],
  4: ['Hand-rolled silk twill scarf, 70 × 70 cm, printed in Como.', `${ONE} · Colour: rust paisley, ink blue`],
  5: ['Fine-gauge merino cardigan with horn buttons, made in Portugal.', `${SIZES} · Colour: grey marl, oat, forest`],
  6: ['Heavyweight organic cotton tee, boxy fit, 220 gsm.', `${SIZES} · Colour: white, ecru, black, navy`],
  7: ['Rigid Japanese denim jacket, chore cut, two chest pockets.', `${SIZES} · Colour: mid blue, rinse`],
  8: ['Pleated midi skirt in recycled satin with an elastic back waist.', `${SIZES} · Colour: olive, black`],
  9: ['Chunky ribbed beanie in lambswool.', `${ONE} · Colour: rust, charcoal, oat`],
  10: ['Heavy canvas tote with leather handles and an inside zip pocket.', `${ONE} · Colour: natural, black`],
  11: ['Vegetable-tanned leather belt with a solid brass buckle, 3 cm wide.', 'Size: 75, 85, 95, 105 · Colour: tan, black'],
  12: ['Classic double-breasted trench coat in water-resistant cotton gabardine.', `${SIZES} · Colour: camel, stone`],
};

export interface Piece { n: number; sku: string; name: string; price: number; floor: number; text: string; options: string; zh: string; ar: string; fr: string }
/** The rest of the range. */
export const MORE: Piece[] = [
  { n: 13, sku: 'HS-BLZ-13', name: 'Unlined wool blazer', price: 165, floor: 140, text: 'Soft-shouldered blazer in a light wool, unlined for an easy drape.', options: `${SIZES} · Colour: charcoal, camel`, zh: '羊毛西装外套', ar: 'بليزر صوف', fr: 'blazer en laine' },
  { n: 14, sku: 'HS-KNT-14', name: 'Cable-knit jumper', price: 120, floor: 102, text: 'Chunky cable-knit jumper in British wool.', options: `${SIZES} · Colour: cream, navy`, zh: '麻花针织毛衣', ar: 'كنزة مضفرة', fr: 'pull torsadé' },
  { n: 15, sku: 'HS-POL-15', name: 'Merino polo', price: 85, floor: 72, text: 'Knitted merino polo with a three-button placket.', options: `${SIZES} · Colour: navy, ecru, chocolate`, zh: '美利奴Polo衫', ar: 'قميص بولو مرينو', fr: 'polo en mérinos' },
  { n: 16, sku: 'HS-CHN-16', name: 'Straight chinos', price: 78, floor: 66, text: 'Straight-leg chinos in organic cotton twill.', options: 'Size: 28, 30, 32, 34, 36 · Colour: stone, olive, navy', zh: '直筒卡其裤', ar: 'بنطال تشينو', fr: 'chino droit' },
  { n: 17, sku: 'HS-JNS-17', name: 'Straight-leg jeans', price: 95, floor: 80, text: 'High-rise straight jeans in rigid organic denim.', options: 'Size: 24, 26, 28, 30, 32 · Colour: light wash, indigo', zh: '直筒牛仔裤', ar: 'جينز مستقيم', fr: 'jean droit' },
  { n: 18, sku: 'HS-SLD-18', name: 'Linen slip dress', price: 92, floor: 78, text: 'Bias-cut slip dress in washed linen with adjustable straps.', options: `${SIZES} · Colour: sand, black`, zh: '亚麻吊带裙', ar: 'فستان كتان بحمالات', fr: 'robe nuisette en lin' },
  { n: 19, sku: 'HS-SHD-19', name: 'Poplin shirt dress', price: 98, floor: 83, text: 'Belted shirt dress in crisp cotton poplin.', options: `${SIZES} · Colour: blue stripe, white`, zh: '衬衫裙', ar: 'فستان قميص', fr: 'robe chemise' },
  { n: 20, sku: 'HS-OVS-20', name: 'Overshirt in brushed cotton', price: 89, floor: 76, text: 'Heavy brushed-cotton overshirt with patch pockets.', options: `${SIZES} · Colour: forest check, brown`, zh: '衬衫外套', ar: 'قميص خارجي', fr: 'surchemise' },
  { n: 21, sku: 'HS-PCT-21', name: 'Wool pea coat', price: 210, floor: 180, text: 'Double-breasted pea coat in melton wool.', options: `${SIZES} · Colour: navy, black`, zh: '羊毛双排扣大衣', ar: 'معطف صوف', fr: 'caban en laine' },
  { n: 22, sku: 'HS-PUF-22', name: 'Recycled puffer vest', price: 115, floor: 98, text: 'Lightweight gilet filled with recycled insulation.', options: `${SIZES} · Colour: black, sage`, zh: '羽绒背心', ar: 'سترة منفوخة', fr: 'doudoune sans manches' },
  { n: 23, sku: 'HS-HOD-23', name: 'Loopback hoodie', price: 82, floor: 70, text: 'Organic cotton loopback hoodie, garment dyed.', options: `${SIZES} · Colour: grey marl, washed black`, zh: '连帽卫衣', ar: 'هودي قطن', fr: 'sweat à capuche' },
  { n: 24, sku: 'HS-SWT-24', name: 'Crew sweatshirt', price: 72, floor: 61, text: 'Classic crew sweatshirt in heavyweight organic cotton.', options: `${SIZES} · Colour: oat, navy`, zh: '圆领卫衣', ar: 'سويت شيرت', fr: 'sweat col rond' },
  { n: 25, sku: 'HS-LTE-25', name: 'Long-sleeve tee', price: 44, floor: 37, text: 'Long-sleeve organic cotton tee with a fine rib.', options: `${SIZES} · Colour: white, black, stripe`, zh: '长袖T恤', ar: 'تيشيرت بأكمام طويلة', fr: 't-shirt manches longues' },
  { n: 26, sku: 'HS-TNK-26', name: 'Ribbed tank top', price: 32, floor: 27, text: 'Fitted ribbed tank in organic cotton and a little elastane.', options: `${SIZES} · Colour: white, black, sage`, zh: '罗纹背心', ar: 'توب ضيق', fr: 'débardeur côtelé' },
  { n: 27, sku: 'HS-SHT-27', name: 'Linen shorts', price: 58, floor: 49, text: 'Relaxed drawstring shorts in washed linen.', options: `${SIZES} · Colour: sand, navy`, zh: '亚麻短裤', ar: 'شورت كتان', fr: 'short en lin' },
  { n: 28, sku: 'HS-CUL-28', name: 'Cropped culottes', price: 79, floor: 67, text: 'Wide cropped culottes in a fluid twill.', options: `${SIZES} · Colour: black, terracotta`, zh: '七分阔腿裤', ar: 'بنطال كولوت', fr: 'jupe-culotte' },
  { n: 29, sku: 'HS-JMP-29', name: 'Utility jumpsuit', price: 135, floor: 115, text: 'Cotton drill boilersuit with a belted waist.', options: `${SIZES} · Colour: khaki, navy`, zh: '工装连体裤', ar: 'أفرول', fr: 'combinaison utilitaire' },
  { n: 30, sku: 'HS-SKM-30', name: 'Satin midi slip skirt', price: 68, floor: 58, text: 'Bias-cut satin skirt that falls to mid-calf.', options: `${SIZES} · Colour: champagne, black`, zh: '缎面半身裙', ar: 'تنورة ساتان', fr: 'jupe en satin' },
  { n: 31, sku: 'HS-BAG-31', name: 'Leather crossbody bag', price: 145, floor: 125, text: 'Small crossbody bag in full-grain leather, adjustable strap.', options: `${ONE} · Colour: tan, black`, zh: '皮革斜挎包', ar: 'حقيبة جلد كروس', fr: 'sac bandoulière en cuir' },
  { n: 32, sku: 'HS-WAL-32', name: 'Leather card wallet', price: 38, floor: 32, text: 'Slim card holder with four slots, vegetable-tanned leather.', options: `${ONE} · Colour: tan, black`, zh: '皮革卡包', ar: 'محفظة بطاقات', fr: 'porte-cartes en cuir' },
  { n: 33, sku: 'HS-SCK-33', name: 'Merino socks, pack of 3', price: 28, floor: 24, text: 'Ribbed merino socks, three pairs.', options: 'Size: 36–40, 41–46 · Colour: mixed neutrals', zh: '美利奴袜子三双装', ar: 'جوارب مرينو', fr: 'chaussettes en mérinos' },
  { n: 34, sku: 'HS-CAP-34', name: 'Cotton baseball cap', price: 34, floor: 29, text: 'Six-panel cap in washed cotton twill with a brass clasp.', options: `${ONE} · Colour: navy, stone`, zh: '棒球帽', ar: 'قبعة بيسبول', fr: 'casquette en coton' },
  { n: 35, sku: 'HS-SNK-35', name: 'Leather sneakers', price: 140, floor: 120, text: 'Minimal low-top sneakers in Portuguese leather.', options: 'Size: 36, 37, 38, 39, 40, 41, 42, 43, 44, 45 · Colour: white, white and tan', zh: '皮革运动鞋', ar: 'حذاء رياضي جلد', fr: 'baskets en cuir' },
  { n: 36, sku: 'HS-LFR-36', name: 'Suede loafers', price: 155, floor: 132, text: 'Unlined suede loafers with a leather sole.', options: 'Size: 36, 37, 38, 39, 40, 41, 42, 43, 44 · Colour: chocolate, sand', zh: '麂皮乐福鞋', ar: 'حذاء لوفر شامواه', fr: 'mocassins en daim' },
  { n: 37, sku: 'HS-SCW-37', name: 'Lambswool scarf', price: 55, floor: 47, text: 'Oversized brushed lambswool scarf with fringed ends.', options: `${ONE} · Colour: camel, grey check`, zh: '羊毛围巾', ar: 'وشاح صوف', fr: 'écharpe en laine' },
  { n: 38, sku: 'HS-GLV-38', name: 'Lambswool gloves', price: 36, floor: 31, text: 'Chunky knitted lambswool gloves with a ribbed cuff.', options: 'Size: S/M, L/XL · Colour: oat, charcoal', zh: '羊毛手套', ar: 'قفازات صوف', fr: 'gants en laine' },
  { n: 39, sku: 'HS-PJM-39', name: 'Cotton pyjama set', price: 105, floor: 90, text: 'Two-piece pyjama set in brushed cotton flannel with piping.', options: `${SIZES} · Colour: blue stripe, sage`, zh: '纯棉睡衣套装', ar: 'طقم بيجامة', fr: 'pyjama en coton' },
  { n: 40, sku: 'HS-GFT-40', name: 'Gift card', price: 50, floor: 50, text: 'A Halden gift card, sent by e-mail, valid for two years online and in the studio.', options: 'Value: £25, £50, £100, £200', zh: '礼品卡', ar: 'بطاقة هدية', fr: 'carte cadeau' },
];

/** Every piece's words and options, the new pieces, their prices, names in three languages and photos. */
export function catalogueSql(photos: ReadonlyMap<string, Uint8Array>): string {
  const out: string[] = [];
  const opts = (text: string): string => JSON.stringify(text.split(' · ').map((part) => {
    const [name, values] = part.split(': ');
    return { name: name!, values: values!.split(', ') };
  }));
  for (const [n, [text, options]] of Object.entries(FIRST)) {
    out.push(`update products set description = '${esc(text)}', options = '${esc(opts(options))}'::jsonb where id = '${id('d', Number(n))}';`);
  }
  for (const p of MORE) {
    const pid = id('d', p.n);
    out.push(
      `insert into products (id, business_id, sku, name, description, options, category, unit, moq, price_usd_per_unit, currency, created_at) values ('${pid}', '${B}', '${p.sku}', '${esc(p.name)}', '${esc(p.text)}', '${esc(opts(p.options))}'::jsonb, 'apparel', 'item', null, ${p.price}, 'GBP', now() - interval '${300 - p.n * 5} days');`,
      `insert into pricing_policy (business_id, product_id, floor_price_usd, currency, max_discount_pct, human_required_above_pct) values ('${B}', '${pid}', ${p.floor}, 'GBP', 15, 10);`,
      `insert into price_tiers (product_id, min_qty, unit_price_usd, currency) values ('${pid}', 1, ${p.price}, 'GBP');`,
      `insert into product_aliases (product_id, alias, language, alias_type) values ('${pid}', '${esc(p.name.toLowerCase())}', 'en', 'common'), ('${pid}', '${esc(p.zh)}', 'zh', 'zh'), ('${pid}', '${esc(p.ar)}', 'ar', 'ar'), ('${pid}', '${esc(p.fr)}', 'fr', 'fr') on conflict do nothing;`,
      `insert into product_knowledge (business_id, product_id, kind, label, content, source_language, source, status, created_at, updated_at) values ('${B}', '${pid}', 'specification', 'About it', '${esc(`${p.text} ${p.options.replace(' · ', '. ')}.`)}', 'en', 'owner_confirmed', 'active', now() - interval '60 days', now() - interval '20 days');`,
    );
  }
  // Photos: a real one in tools/showcase/photos/halden/ wins over the drawn one; a new piece gets one only from there.
  for (let n = 1; n <= 40; n++) {
    const sku = n <= 12 ? null : MORE.find((p) => p.n === n)!.sku;
    const key = [...photos.keys()].find((k) => k.startsWith('halden/') && (sku ? k === `halden/${sku}.jpg` : k.startsWith(`halden/HS-`) && k.includes(`-${String(n).padStart(2, '0')}.jpg`)));
    if (!key) continue;
    const hex = Buffer.from(photos.get(key)!).toString('hex');
    const token = `halden-showcase-product-photo-${String(n).padStart(2, '0')}-jpg`;
    out.push(`delete from product_images where product_id = '${id('d', n)}';`,
      `insert into product_images (id, product_id, url, is_primary, sort_order, token, media_type, bytes) values ('${id('5', n)}', '${id('d', n)}', '/media/${token}', true, 0, '${token}', 'image/jpeg', decode('${hex}', 'hex'));`);
  }
  return out.join('\n');
}

/** Faces: tools/showcase/photos/<name>/people/<n>.jpg for the team, …/customers/<n>.jpg for customers (by client number). */
export function facesSql(showcase: string, ns: string, photos: ReadonlyMap<string, Uint8Array>): string {
  const idOf = (kind: string, n: number): string => `${ns}-0000-4000-8000-${kind}${String(n).padStart(12 - kind.length, '0')}`;
  const out: string[] = [];
  for (const [key, bytes] of photos) {
    const m = new RegExp(`^${showcase}/(people|customers)/(\\d+)\\.jpg$`).exec(key);
    if (!m) continue;
    const n = Number(m[2]), hex = Buffer.from(bytes).toString('hex');
    if (m[1] === 'people') out.push(`update people set photo_type = 'image/jpeg', photo_bytes = decode('${hex}', 'hex'), photo_at = now() - interval '200 days' where id = '${idOf('f', n)}';`);
    else out.push(`insert into client_faces (client_id, business_id, state, content_type, bytes, version, kept_at) select id, business_id, 'kept', 'image/jpeg', decode('${hex}', 'hex'), '${String(n).padStart(12, '0')}', now() - interval '10 days' from clients where id = '${idOf('c', n)}';`);
  }
  return out.join('\n');
}
