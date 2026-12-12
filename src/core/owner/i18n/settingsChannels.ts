/**
 * Jury fix S4 (2026-12-04; thread S) — the words the Channels board and Instagram and Messenger's page add: one
 * status word per place ("Connected", "Not connected", "Waiting for Meta", "Coming soon") and the reason in words,
 * and where Nomi stands with Meta when nothing has been submitted yet (STRAT-5). Written in all five languages;
 * queued for a native read in docs/product/NATIVE-REVIEW-UI.md.
 */
export const SETTINGS_CHANNELS_EN = {
  'chs.waitingMeta': 'Waiting for Meta',
  'chs.meta.notAskedWord': 'Not submitted yet',
  'chs.meta.notAsked': 'Nomi has not yet asked Meta to open Instagram and Messenger to every business. Until Meta approves, only people added for testing can write to you there. Nothing needs redoing when it does.',
  'chs.golive.notAsked': 'asking Meta to open Instagram and Messenger to every business; until Meta approves, only people added for testing get answers there',
  'chs.wa.fees.h': 'What Meta charges',
  'chs.wa.fees': "Since 1 October 2026, Meta charges for WhatsApp replies too. Each number gets 1,000 replies a month free; after that, each reply costs Meta's rate for the customer's country. Meta bills the WhatsApp business account your number belongs to; Nomi's plan does not include it.",
  'chs.wa.fees.pay': "Add a payment method in WhatsApp Manager. Without one, Meta stops delivering your replies once the 1,000 free ones are used.",
  'chs.email.advanced': 'Advanced: send from your own domain',
  'chs.email.advanced.why': 'Only needed to write first by e-mail. Whoever manages your domain adds the records listed here.',
  "chs.shop.fold": "This needs your Shopify admin: step by step",
  "chs.shop.fold.now": "About 10 minutes, signed in to Shopify as the store's owner.",
  "chs.shop.s1": "Sign in to Shopify's Dev Dashboard with the account that owns your store, and create an app (or open the one you have).",
  "chs.shop.s2": "Give the app one permission: read_orders. Nothing else.",
  "chs.shop.s3": "Install the app on this store. It must belong to the same Shopify organization as the store.",
  "chs.shop.s4": "Open the app’s Settings, and copy the Client ID and Client secret shown there.",
  "chs.shop.s5": "Paste them below with your store's address, and press the button at the end.",
} as const;

type Key = keyof typeof SETTINGS_CHANNELS_EN;

export const SETTINGS_CHANNELS_ZH: Record<Key, string> = {
  'chs.waitingMeta': '等 Meta 审批',
  'chs.meta.notAskedWord': '还没有提交',
  'chs.meta.notAsked': 'Nomi 还没有向 Meta 申请向所有商家开放 Instagram 和 Messenger。Meta 批准之前，只有加为测试的人能在那里给你发消息。批准后不用重做。',
  'chs.golive.notAsked': '向 Meta 申请向所有商家开放 Instagram 和 Messenger；Meta 批准之前，只有加为测试的人能在那里收到回复',
  'chs.wa.fees.h': 'Meta 收取的费用',
  'chs.wa.fees': "从 2026 年 10 月 1 日起，Meta 对 WhatsApp 回复也收费。每个号码每月有 1,000 条免费回复；超出后，每条回复按客户所在国家的 Meta 价格收费。费用记在你的号码所属的 WhatsApp 商业账户上，不在 Nomi 的套餐里。",
  'chs.wa.fees.pay': "请在 WhatsApp Manager 里添加付款方式。没有付款方式，1,000 条免费回复用完后，Meta 会停止送达你的回复。",
  'chs.email.advanced': '进阶：用你自己的域名发信',
  'chs.email.advanced.why': '只有在用电子邮件先联系别人时才需要。由管理你域名的人添加这里列出的记录。',
  "chs.shop.fold": "需要在 Shopify 后台操作：分步说明",
  "chs.shop.fold.now": "大约 10 分钟，用店铺所有者的账号登录 Shopify。",
  "chs.shop.s1": "用拥有店铺的账号登录 Shopify 的 Dev Dashboard，新建一个应用（或打开已有的应用）。",
  "chs.shop.s2": "只给这个应用一个权限：read_orders。其他都不要。",
  "chs.shop.s3": "把应用安装到这家店铺上。应用必须和店铺属于同一个 Shopify 组织。",
  "chs.shop.s4": "打开应用的 Settings，复制那里显示的 Client ID 和 Client secret。",
  "chs.shop.s5": "把 Client ID 和 Client secret 连同店铺地址粘贴到下面，然后点最后的按钮。",
};

export const SETTINGS_CHANNELS_AR: Record<Key, string> = {
  'chs.waitingMeta': 'بانتظار ميتا',
  'chs.meta.notAskedWord': 'لم يُقدَّم الطلب بعد',
  'chs.meta.notAsked': 'لم تطلب Nomi بعد من ميتا فتح إنستغرام وماسنجر لكل الأنشطة التجارية. وحتى توافق ميتا، لا يكتب إليك هناك إلا من أُضيفوا للاختبار. ولا حاجة إلى إعادة أي شيء بعد الموافقة.',
  'chs.golive.notAsked': 'طلب فتح إنستغرام وماسنجر لكل الأنشطة التجارية من ميتا؛ وحتى توافق ميتا، لا يتلقّى الردود هناك إلا من أُضيفوا للاختبار',
  'chs.wa.fees.h': 'ما تتقاضاه ميتا',
  'chs.wa.fees': "منذ 1 أكتوبر 2026، تتقاضى ميتا رسومًا عن الردود على واتساب أيضًا. لكل رقم 1,000 رد مجاني في الشهر؛ وبعدها يُحسب كل رد بسعر ميتا لبلد العميل. وتُحسب الرسوم على حساب واتساب للأعمال الذي يتبعه رقمك، ولا تدخل في خطة Nomi.",
  'chs.wa.fees.pay': "يُرجى إضافة وسيلة دفع في مدير واتساب. فبدونها توقف ميتا إيصال ردودك بعد نفاد الردود المجانية الـ1,000.",
  'chs.email.advanced': 'متقدّم: الإرسال من نطاقك الخاص',
  'chs.email.advanced.why': 'لا يلزم إلا للمبادرة بالكتابة عبر البريد الإلكتروني. ويضيف من يدير نطاقك السجلات المذكورة هنا.',
  "chs.shop.fold": "يتطلّب هذا لوحة إدارة Shopify: خطوة بخطوة",
  "chs.shop.fold.now": "نحو 10 دقائق، بحساب Shopify الذي يملك المتجر.",
  "chs.shop.s1": "سجّل الدخول إلى Dev Dashboard في Shopify بالحساب الذي يملك متجرك، وأنشئ تطبيقًا (أو افتح تطبيقك الحالي).",
  "chs.shop.s2": "امنح التطبيق صلاحية واحدة: read_orders. لا شيء غيرها.",
  "chs.shop.s3": "ثبّت التطبيق على هذا المتجر. ويجب أن يتبع مؤسسة Shopify نفسها التي يتبعها المتجر.",
  "chs.shop.s4": "افتح Settings في التطبيق، وانسخ Client ID وClient secret الظاهرين هناك.",
  "chs.shop.s5": "يُرجى لصقهما أدناه مع عنوان متجرك، ثم الضغط على الزر في آخر النموذج.",
};

export const SETTINGS_CHANNELS_ES: Record<Key, string> = {
  'chs.waitingMeta': 'Esperando a Meta',
  'chs.meta.notAskedWord': 'Todavía no enviado',
  'chs.meta.notAsked': 'Nomi todavía no ha pedido a Meta que abra Instagram y Messenger a todos los negocios. Hasta que Meta lo apruebe, solo pueden escribirte allí las personas añadidas para pruebas. No habrá que rehacer nada cuando lo apruebe.',
  'chs.golive.notAsked': 'pedir a Meta que abra Instagram y Messenger a todos los negocios; hasta que Meta lo apruebe, solo reciben respuesta allí las personas añadidas para pruebas',
  'chs.wa.fees.h': 'Lo que cobra Meta',
  'chs.wa.fees': "Desde el 1 de octubre de 2026, Meta también cobra las respuestas de WhatsApp. Cada número tiene 1.000 respuestas gratis al mes; después, cada respuesta cuesta la tarifa de Meta para el país del cliente. Lo factura a la cuenta de WhatsApp Business a la que pertenece tu número; el plan de Nomi no lo incluye.",
  'chs.wa.fees.pay': "Añade un método de pago en WhatsApp Manager. Sin un método de pago, Meta deja de entregar tus respuestas cuando se acaban las 1.000 gratis.",
  'chs.email.advanced': 'Avanzado: enviar desde tu propio dominio',
  'chs.email.advanced.why': 'Solo hace falta para escribir primero por correo. Quien gestiona tu dominio añade los registros que se indican aquí.',
  "chs.shop.fold": "Esto necesita el panel de Shopify: paso a paso",
  "chs.shop.fold.now": "Unos 10 minutos, con la cuenta de Shopify propietaria de la tienda.",
  "chs.shop.s1": "Entra en el Dev Dashboard de Shopify con la cuenta dueña de tu tienda y crea una app (o abre la que ya tienes).",
  "chs.shop.s2": "Da a la app un solo permiso: read_orders. Nada más.",
  "chs.shop.s3": "Instala la app en esta tienda. Debe pertenecer a la misma organización de Shopify que la tienda.",
  "chs.shop.s4": "Abre Settings en la app y copia el Client ID y el Client secret que aparecen ahí.",
  "chs.shop.s5": "Pégalos abajo con la dirección de tu tienda y pulsa el botón del final.",
};

export const SETTINGS_CHANNELS_FR: Record<Key, string> = {
  'chs.waitingMeta': 'En attente de Meta',
  'chs.meta.notAskedWord': 'Pas encore demandé',
  'chs.meta.notAsked': 'Nomi n’a pas encore demandé à Meta d’ouvrir Instagram et Messenger à toutes les entreprises. Jusqu’à l’accord de Meta, seules les personnes ajoutées pour les essais peuvent vous y écrire. Rien ne sera à refaire ensuite.',
  'chs.golive.notAsked': 'demander à Meta d’ouvrir Instagram et Messenger à toutes les entreprises ; d’ici son accord, seules les personnes ajoutées pour les essais y reçoivent une réponse',
  'chs.wa.fees.h': 'Ce que Meta facture',
  'chs.wa.fees': "Depuis le 1er octobre 2026, Meta facture aussi les réponses WhatsApp. Chaque numéro a 1 000 réponses gratuites par mois ; au-delà, chaque réponse coûte le tarif de Meta pour le pays du client. Meta le facture au compte WhatsApp Business dont dépend votre numéro ; l’abonnement Nomi ne le comprend pas.",
  'chs.wa.fees.pay': "Ajoutez un moyen de paiement dans WhatsApp Manager. Sans lui, Meta cesse de remettre vos réponses une fois les 1 000 gratuites utilisées.",
  'chs.email.advanced': 'Avancé : envoyer depuis votre propre domaine',
  'chs.email.advanced.why': 'Utile seulement pour écrire en premier par e-mail. La personne qui gère votre domaine ajoute les enregistrements indiqués ici.',
  "chs.shop.fold": "Cela demande l’administration Shopify : pas à pas",
  "chs.shop.fold.now": "Environ 10 minutes, avec le compte Shopify propriétaire de la boutique.",
  "chs.shop.s1": "Connectez-vous au Dev Dashboard de Shopify avec le compte propriétaire de votre boutique, et créez une app (ou ouvrez celle que vous avez).",
  "chs.shop.s2": "Donnez à l’app une seule autorisation : read_orders. Rien d’autre.",
  "chs.shop.s3": "Installez l’app sur cette boutique. L’app doit appartenir à la même organisation Shopify que la boutique.",
  "chs.shop.s4": "Ouvrez Settings dans l’app, et copiez le Client ID et le Client secret affichés.",
  "chs.shop.s5": "Collez-les ci-dessous avec l’adresse de votre boutique, puis appuyez sur le bouton à la fin.",
};
