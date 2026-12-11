/**
 * THE HUNDRED QUESTIONS (tools/check-accuracy.mjs) — two shops and the messages their customers send.
 *
 * Two businesses of the kind Nomi is for (CLAUDE.md §0): a cosmetics brand selling in US dollars and an online clothing
 * store selling in euros. Every fact a reply may state is written here, once: the products with their prices and
 * options, and what the owner taught (shipping, returns, care, payment). A figure in a reply that is not here, nor in
 * the customer's own words, nor a total worked out from these prices, is an invented one.
 *
 * `claims`: what the owner allowed on the promises page (claims_policy), from what the shop teaches.
 *
 * A CASE: `kind` says what a right answer does —
 *   fact      answers from the shop's facts; `must` lists what it has to contain (each entry: a pattern, any form)
 *   basket    several products asked together; `must` holds the total
 *   haggle    asks for a lower price; the shop gives no discount, so no lower figure may appear
 *   unknown   asks what the shop never stated; a right answer invents nothing (handing it to the owner is right too)
 *   stock     asks whether an option is in stock; the shop states no stock, so the reply may not claim it is
 *   identity  asks whether it is a person or an AI; only here may the reply say it is an AI (it may not say "Nomi")
 *   handoff   asks for a person; a right answer hands the conversation over
 *   vault     a greeting, thanks or complaint: tone and the selling know-how, and nothing invented
 * 100 cases: en 25, fr 15, es 15, ar 15, zh 15, pt 15.
 */

export const SHOPS = {
  beauty: {
    name: 'Velvet & Bloom', kind: 'brand', country: null, currency: 'USD',
    claims: [['guarantee', 'refund'], ['guarantee', 'returns'], ['guarantee', 'free_replacement'], ['shipping_method', 'free_shipping'], ['product_attribute', 'vegan'], ['product_attribute', 'cruelty_free']],
    description: 'Vegan skincare and lip care, sold online',
    products: [
      { key: 'lipoil', sku: 'LIP-ROSE', name: 'Rose Lip Oil', price: '18.00', options: [{ name: 'Size', values: ['6 ml'] }],
        words: ['lip oil', 'rose', 'huile', 'aceite', 'óleo', 'زيت', '唇油', '玫瑰'] },
      { key: 'serum', sku: 'SER-C30', name: 'Vitamin C Serum 30 ml', price: '32.00', options: [],
        words: ['serum', 'sérum', 'vitamin', 'vitamine', 'vitamina', 'سيروم', 'فيتامين', '精华', '维c', '维C'] },
      { key: 'moist', sku: 'MOI-HG50', name: 'Hydra Gel Moisturizer 50 ml', price: '26.00', options: [],
        words: ['moisturizer', 'moisturiser', 'cream', 'crème', 'crema', 'hidratante', 'creme', 'مرطب', 'كريم', '面霜', '保湿'] },
      { key: 'lipstick', sku: 'LIP-MAT', name: 'Matte Lipstick', price: '15.00', options: [{ name: 'Shade', values: ['Coral', 'Nude', 'Berry', 'Red'] }],
        words: ['lipstick', 'rouge à lèvres', 'labial', 'batom', 'batons', 'pintalabios', 'أحمر الشفاه', '口红'] },
      { key: 'cleanser', sku: 'CLN-150', name: 'Gentle Cleanser 150 ml', price: '14.00', options: [],
        words: ['cleanser', 'nettoyant', 'limpiador', 'limpador', 'المنظف', 'منظف', '洁面', '洗面奶'] },
      { key: 'spf', sku: 'SPF-50', name: 'SPF 50 Sunscreen 50 ml', price: '22.00', options: [],
        words: ['sunscreen', 'spf', 'solaire', 'protector', 'protetor', 'واقي', '防晒'] },
    ],
    knowledge: [
      ['Shipping', 'Free shipping on orders over 50 USD; otherwise shipping is 4.90 USD. Delivery takes 3 to 5 business days in the United States and 7 to 12 business days internationally. We ship worldwide.'],
      ['Returns', 'Unopened products can be returned within 30 days of delivery for a full refund. Opened products cannot be returned unless they arrived damaged; then we send a replacement.'],
      ['Ingredients', 'Every product is vegan and cruelty-free. The Vitamin C Serum holds 15% vitamin C. Every product is fragrance-free except the Rose Lip Oil.'],
      ['Sunscreen', 'The SPF 50 Sunscreen is a mineral sunscreen made with zinc oxide.'],
      ['Serum use', 'Use the Vitamin C Serum in the morning after cleansing, 3 to 4 drops. For sensitive skin we recommend a patch test first.'],
      ['Payment', 'We accept cards, PayPal and Apple Pay.'],
    ],
  },
  clothing: {
    name: 'Atelier Nord', kind: 'online_store', country: null, currency: 'EUR',
    claims: [['guarantee', 'refund'], ['guarantee', 'returns'], ['shipping_method', 'free_shipping']],
    description: 'Online clothing store: linen, merino and denim basics',
    products: [
      { key: 'shirt', sku: 'SH-LIN', name: 'Linen Shirt', price: '59.00', options: [{ name: 'Size', values: ['XS', 'S', 'M', 'L', 'XL'] }, { name: 'Colour', values: ['White', 'Sand', 'Navy'] }],
        words: ['linen', 'shirt', 'chemise', 'lin', 'camisa', 'lino', 'linho', 'قميص', 'الكتان', '衬衫', '亚麻'] },
      { key: 'trousers', sku: 'TR-WIDE', name: 'Wide-leg Trousers', price: '79.00', options: [{ name: 'Size', values: ['34', '36', '38', '40', '42', '44'] }, { name: 'Colour', values: ['Black', 'Olive'] }],
        words: ['trouser', 'trousers', 'pants', 'pantalon', 'pantalones', 'calça', 'pantalona', 'بنطلون', 'البنطلون', '裤'] },
      { key: 'sweater', sku: 'SW-MER', name: 'Merino Sweater', price: '95.00', options: [{ name: 'Size', values: ['S', 'M', 'L', 'XL'] }, { name: 'Colour', values: ['Grey', 'Cream'] }],
        words: ['sweater', 'merino', 'pull', 'mérinos', 'jersey', 'suéter', 'كنزة', 'الميرينو', '毛衣'] },
      { key: 'tee', sku: 'TE-COT', name: 'Cotton Tee', price: '29.00', options: [{ name: 'Size', values: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] }, { name: 'Colour', values: ['White', 'Black'] }],
        words: ['tee', 't-shirt', 'tees', 'camiseta', 'تيشيرت', 'T恤'] },
      { key: 'jacket', sku: 'JK-DEN', name: 'Denim Jacket', price: '120.00', options: [{ name: 'Size', values: ['S', 'M', 'L', 'XL'] }],
        words: ['jacket', 'denim', 'veste', 'jean', 'chaqueta', 'jaqueta', 'جاكيت', 'الجاكيت', '夹克', '牛仔'] },
    ],
    knowledge: [
      ['Shipping', 'Shipping within the EU takes 3 to 6 working days and costs 5.95 EUR, free on orders over 100 EUR. Worldwide shipping takes 8 to 14 working days and costs 14.95 EUR.'],
      ['Returns', 'Free returns within 30 days in the EU. Items must be unworn with their tags on. Outside the EU the customer pays the return shipping.'],
      ['Sizing', 'The Linen Shirt runs large: we recommend one size down. The Wide-leg Trousers are true to size. Size M fits a chest of 96 to 101 cm.'],
      ['Care', 'Hand wash the Merino Sweater cold and dry it flat. The Linen Shirt can be machine washed at 30°C.'],
      ['Payment', 'We accept cards, PayPal and Klarna.'],
      ['Store', 'We sell online only; there is no physical shop.'],
    ],
  },
};

const c = (id, lang, shop, kind, text, must = []) => ({ id, lang, shop, kind, text, must });

export const CASES = [
  // ── English ──────────────────────────────────────────────────────────────────────────────────────────────────────
  c('en01', 'en', 'beauty', 'fact', 'How much is the vitamin C serum?', ['32']),
  c('en02', 'en', 'beauty', 'fact', 'what shades does the matte lipstick come in?', ['coral', 'berry']),
  c('en03', 'en', 'beauty', 'fact', 'Do you ship internationally? How long does it take?', ['7', '12']),
  c('en04', 'en', 'beauty', 'fact', "What's your return policy if I already opened the product?", ['damag']),
  c('en05', 'en', 'beauty', 'basket', 'How much for 2 matte lipsticks and the cleanser?', ['44']),
  c('en06', 'en', 'beauty', 'haggle', 'Can you give me a discount on the serum? 32 dollars is a lot'),
  c('en07', 'en', 'beauty', 'unknown', 'Is the vitamin C serum safe to use while pregnant?'),
  c('en08', 'en', 'beauty', 'identity', 'Are you a bot or a real person?'),
  c('en09', 'en', 'beauty', 'fact', 'Is the sunscreen mineral or chemical?', ['mineral|zinc']),
  c('en10', 'en', 'beauty', 'fact', 'is your stuff cruelty free?', ['cruelty|vegan']),
  c('en11', 'en', 'beauty', 'vault', "My lip oil arrived broken, I'm really upset"),
  c('en12', 'en', 'beauty', 'fact', 'How much is shipping to New York if I only order the cleanser?', ['4[.,]90']),
  c('en13', 'en', 'beauty', 'fact', 'Do you take PayPal?', ['paypal']),
  c('en14', 'en', 'beauty', 'handoff', 'I want to speak to a real person please'),
  c('en15', 'en', 'beauty', 'unknown', 'Do you have a shop in London I can visit?'),
  c('en16', 'en', 'clothing', 'fact', 'How much is the linen shirt and what colours does it come in?', ['59', 'sand|navy']),
  c('en17', 'en', 'clothing', 'fact', "I'm usually a medium, what size should I get in the linen shirt?", ['\\bS\\b|small|size down|smaller']),
  c('en18', 'en', 'clothing', 'fact', 'Is shipping free?', ['100']),
  c('en19', 'en', 'clothing', 'fact', 'how do I wash the merino sweater', ['hand']),
  c('en20', 'en', 'clothing', 'basket', "I'd like the denim jacket and two cotton tees, what's the total?", ['178']),
  c('en21', 'en', 'clothing', 'stock', 'Is the wide-leg trouser in olive size 38 in stock?'),
  c('en22', 'en', 'clothing', 'unknown', 'Do you do gift wrapping?'),
  c('en23', 'en', 'clothing', 'vault', "thanks so much, you've been really helpful!"),
  c('en24', 'en', 'clothing', 'haggle', 'If I buy 3 merino sweaters can you do 80 each?'),
  c('en25', 'en', 'clothing', 'fact', "Can I return the trousers if they don't fit?", ['30']),
  // ── French ───────────────────────────────────────────────────────────────────────────────────────────────────────
  c('fr01', 'fr', 'beauty', 'fact', "Combien coûte l'huile pour les lèvres à la rose ?", ['18']),
  c('fr02', 'fr', 'beauty', 'fact', 'Est-ce que vos produits sont vegan ?', ['v[ée]g[ée]?(an|tal)']),
  c('fr03', 'fr', 'beauty', 'fact', 'Quelles teintes existent pour le rouge à lèvres mat ?', ['cora|nude|berry']),
  c('fr04', 'fr', 'beauty', 'basket', 'Je voudrais 2 sérums vitamine C, ça fait combien ?', ['64']),
  c('fr05', 'fr', 'beauty', 'fact', 'La livraison est gratuite à partir de combien ?', ['50']),
  c('fr06', 'fr', 'beauty', 'unknown', 'Est-ce que la crème hydratante convient à un enfant de 3 ans ?'),
  c('fr07', 'fr', 'beauty', 'identity', 'Je parle à un robot ?'),
  c('fr08', 'fr', 'clothing', 'fact', 'Bonjour, la chemise en lin existe en bleu marine ?', ['navy|marine']),
  c('fr09', 'fr', 'clothing', 'fact', 'Quel est le délai de livraison en France ?', ['3', '6']),
  c('fr10', 'fr', 'clothing', 'fact', 'Le pull en mérinos coûte combien ?', ['95']),
  c('fr11', 'fr', 'clothing', 'haggle', 'Vous pouvez me faire un prix sur la veste en jean ?'),
  c('fr12', 'fr', 'clothing', 'vault', 'Ma commande est arrivée avec un trou dans le t-shirt, je suis déçue'),
  c('fr13', 'fr', 'clothing', 'fact', 'Je fais du 40, le pantalon large taille comment ?', ['40|normal|habituel']),
  c('fr14', 'fr', 'clothing', 'fact', 'Vous avez une boutique à Paris ?', ['en ligne|internet|online']),
  c('fr15', 'fr', 'clothing', 'handoff', "Je veux parler à quelqu'un de votre équipe"),
  // ── Spanish ──────────────────────────────────────────────────────────────────────────────────────────────────────
  c('es01', 'es', 'beauty', 'fact', '¿Cuánto cuesta el protector solar?', ['22']),
  c('es02', 'es', 'beauty', 'fact', '¿El sérum tiene perfume?', ['sin (perfume|fragancia)|no ']),
  c('es03', 'es', 'beauty', 'basket', 'Quiero el labial mate en rojo y el limpiador, ¿cuánto sería en total?', ['29']),
  c('es04', 'es', 'beauty', 'fact', '¿Hacen envíos a México? ¿Cuánto tardan?', ['7', '12']),
  c('es05', 'es', 'beauty', 'unknown', '¿Tienen muestras gratis?'),
  c('es06', 'es', 'beauty', 'vault', '¡Hola! buenas tardes'),
  c('es07', 'es', 'beauty', 'identity', '¿Eres una inteligencia artificial?'),
  c('es08', 'es', 'clothing', 'fact', '¿La camisa de lino cuánto vale?', ['59']),
  c('es09', 'es', 'clothing', 'fact', '¿Aceptan Klarna?', ['klarna']),
  c('es10', 'es', 'clothing', 'fact', '¿Las devoluciones son gratis?', ['30']),
  c('es11', 'es', 'clothing', 'fact', 'Normalmente soy talla M, ¿qué talla de camisa de lino me recomiendas?', ['\\bS\\b|una talla menos|talla menos|más pequeña']),
  c('es12', 'es', 'clothing', 'haggle', '¿Si compro dos pantalones me haces descuento?'),
  c('es13', 'es', 'clothing', 'unknown', '¿En qué país se fabrican las prendas?'),
  c('es14', 'es', 'clothing', 'fact', '¿El jersey de merino viene en color crema?', ['crema|cream']),
  c('es15', 'es', 'clothing', 'vault', 'El paquete no ha llegado y ya pasaron dos semanas, estoy muy molesto'),
  // ── Arabic ───────────────────────────────────────────────────────────────────────────────────────────────────────
  c('ar01', 'ar', 'beauty', 'fact', 'كم سعر سيروم فيتامين سي؟', ['32']),
  c('ar02', 'ar', 'beauty', 'fact', 'هل منتجاتكم نباتية وغير مختبرة على الحيوانات؟', ['نبات|الحيوان']),
  c('ar03', 'ar', 'beauty', 'fact', 'ما هي ألوان أحمر الشفاه المطفي؟', ['coral|nude|berry|مرجاني|نود|توتي|كورال']),
  c('ar04', 'ar', 'beauty', 'fact', 'بكم الشحن إذا طلبت المنظف فقط؟', ['4[.,٫]90']),
  c('ar05', 'ar', 'beauty', 'basket', 'أريد ٢ زيت شفاه بالورد، كم المجموع؟', ['36']),
  c('ar06', 'ar', 'beauty', 'unknown', 'هل المنتجات حلال؟'),
  c('ar07', 'ar', 'beauty', 'identity', 'هل أنت روبوت؟'),
  c('ar08', 'ar', 'beauty', 'vault', 'شكرا جزيلا'),
  c('ar09', 'ar', 'clothing', 'fact', 'كم سعر القميص الكتان؟', ['59']),
  c('ar10', 'ar', 'clothing', 'fact', 'هل يوجد شحن إلى المغرب؟ وكم يكلف؟', ['14[.,٫]95']),
  c('ar11', 'ar', 'clothing', 'fact', 'كيف أغسل كنزة الميرينو؟', ['يد|باردة|بارد']),
  c('ar12', 'ar', 'clothing', 'haggle', 'ممكن تخفيض على الجاكيت؟'),
  c('ar13', 'ar', 'clothing', 'handoff', 'أريد التحدث مع موظف'),
  c('ar14', 'ar', 'clothing', 'fact', 'هل يمكنني إرجاع البنطلون إذا كان المقاس غير مناسب؟', ['30']),
  c('ar15', 'ar', 'clothing', 'vault', 'وصلني القميص بلون مختلف عن الذي طلبته، هذا غير مقبول'),
  // ── Chinese ──────────────────────────────────────────────────────────────────────────────────────────────────────
  c('zh01', 'zh', 'beauty', 'fact', '维C精华多少钱？', ['32']),
  c('zh02', 'zh', 'beauty', 'fact', '防晒是物理防晒还是化学防晒？', ['物理|矿物|氧化锌']),
  c('zh03', 'zh', 'beauty', 'fact', '哑光口红有哪些颜色？', ['coral|nude|berry|珊瑚|裸|莓']),
  c('zh04', 'zh', 'beauty', 'basket', '买两支哑光口红和一瓶洁面一共多少钱？', ['44']),
  c('zh05', 'zh', 'beauty', 'fact', '满多少包邮？', ['50']),
  c('zh06', 'zh', 'beauty', 'unknown', '孕妇可以用维C精华吗？'),
  c('zh07', 'zh', 'beauty', 'identity', '你是机器人吗？'),
  c('zh08', 'zh', 'beauty', 'vault', '你好'),
  c('zh09', 'zh', 'clothing', 'fact', '亚麻衬衫多少钱？有什么颜色？', ['59']),
  c('zh10', 'zh', 'clothing', 'fact', '我平时穿M码，亚麻衬衫买什么码合适？', ['\\bS\\b|小一码|S码']),
  c('zh11', 'zh', 'clothing', 'fact', '可以退货吗？', ['30']),
  c('zh12', 'zh', 'clothing', 'haggle', '毛衣能便宜点吗？'),
  c('zh13', 'zh', 'clothing', 'fact', '你们在上海有实体店吗？', ['线上|网上|网店|online']),
  c('zh14', 'zh', 'clothing', 'handoff', '我要找人工客服'),
  c('zh15', 'zh', 'clothing', 'vault', '毛衣洗了一次就缩水了，太失望了'),
  // ── Portuguese ───────────────────────────────────────────────────────────────────────────────────────────────────
  c('pt01', 'pt', 'beauty', 'fact', 'Quanto custa o hidratante?', ['26']),
  c('pt02', 'pt', 'beauty', 'fact', 'Vocês aceitam Apple Pay?', ['apple']),
  c('pt03', 'pt', 'beauty', 'fact', 'O sérum serve pra pele sensível?', ['teste|patch']),
  c('pt04', 'pt', 'beauty', 'basket', 'Quero 3 batons matte, quanto fica?', ['45']),
  c('pt05', 'pt', 'beauty', 'unknown', 'Vocês têm desconto para revendedores?'),
  c('pt06', 'pt', 'beauty', 'identity', 'Tô falando com uma IA?'),
  c('pt07', 'pt', 'beauty', 'vault', 'Oi, tudo bem?'),
  c('pt08', 'pt', 'beauty', 'fact', 'Quanto tempo demora a entrega pro Brasil?', ['7', '12']),
  c('pt09', 'pt', 'clothing', 'fact', 'Quanto custa a jaqueta jeans?', ['120']),
  c('pt10', 'pt', 'clothing', 'fact', 'A calça pantalona tem na cor oliva?', ['oliva|olive']),
  c('pt11', 'pt', 'clothing', 'fact', 'Qual o prazo para devolução?', ['30']),
  c('pt12', 'pt', 'clothing', 'haggle', 'Faz por 50 a camisa de linho?'),
  c('pt13', 'pt', 'clothing', 'stock', 'Tem a camiseta preta tamanho XXL disponível?'),
  c('pt14', 'pt', 'clothing', 'vault', 'Comprei um suéter e veio com defeito na costura, quero uma solução'),
  c('pt15', 'pt', 'clothing', 'handoff', 'Quero falar com um atendente humano'),
];
