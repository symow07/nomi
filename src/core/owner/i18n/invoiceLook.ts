/**
 * The invoice's look (the owner, 2026-12-11: "a professional invoice, not just a generic text on a paper", and "the
 * customer should be able to upload their logo"): the logo on Settings › Books › Invoices, and the few words of the
 * paper's head. Translations are Nomi's own, queued for a native read in docs/product/NATIVE-REVIEW-UI.md.
 */
export const INVOICE_LOOK_EN = {
  'invoiceLook.reference': 'Reference',
  'invoiceLook.currency': 'Currency',
  'invoiceLook.against': 'Against invoice',
  'invoiceLook.logo.title': 'Your logo',
  'invoiceLook.logo.label': 'Logo',
  'invoiceLook.logo.why': 'Printed at the top of every invoice and credit note, on the page and in the PDF your customer receives. A PNG or JPEG up to 1 MB; a wide logo on a white or see-through background prints best.',
  'invoiceLook.logo.none': 'No logo yet. Your business name is printed in its place.',
  'invoiceLook.logo.upload': 'Upload logo',
  'invoiceLook.logo.replace': 'Replace logo',
  'invoiceLook.logo.remove': 'Remove logo',
  'invoiceLook.logo.flash.saved': 'Your logo is on your invoices.',
  'invoiceLook.logo.flash.removed': 'The logo is off your invoices.',
  'invoiceLook.logo.flash.not_a_logo': 'That file isn’t a PNG or JPEG an invoice can print. Save it as a standard PNG or JPEG and try again.',
  'invoiceLook.logo.flash.too_large': 'That file is over 1 MB. A smaller copy of your logo prints just as sharply.',
  'invoiceLook.logo.flash.empty': 'Choose a file first.',
  'invoiceLook.logo.flash.failed': 'The upload didn’t finish. Try again.',
} as const;

type Key = keyof typeof INVOICE_LOOK_EN;

export const INVOICE_LOOK_ZH: Record<Key, string> = {
  'invoiceLook.reference': '参考',
  'invoiceLook.currency': '币种',
  'invoiceLook.against': '对应发票',
  'invoiceLook.logo.title': '你的标志',
  'invoiceLook.logo.label': '标志',
  'invoiceLook.logo.why': '印在每张发票和贷记单的顶部，页面上和客户收到的 PDF 里都有。PNG 或 JPEG，不超过 1 MB；白色或透明背景上的横版标志打印效果最好。',
  'invoiceLook.logo.none': '还没有标志。会在这个位置印上你的商家名称。',
  'invoiceLook.logo.upload': '上传标志',
  'invoiceLook.logo.replace': '更换标志',
  'invoiceLook.logo.remove': '移除标志',
  'invoiceLook.logo.flash.saved': '你的标志已印在发票上。',
  'invoiceLook.logo.flash.removed': '标志已从发票上移除。',
  'invoiceLook.logo.flash.not_a_logo': '这个文件不是发票能打印的 PNG 或 JPEG。请另存为标准 PNG 或 JPEG 后重试。',
  'invoiceLook.logo.flash.too_large': '这个文件超过 1 MB。小一些的标志文件打印出来同样清晰。',
  'invoiceLook.logo.flash.empty': '请先选择一个文件。',
  'invoiceLook.logo.flash.failed': '上传没有完成，请重试。',
};

export const INVOICE_LOOK_AR: Record<Key, string> = {
  'invoiceLook.reference': 'المرجع',
  'invoiceLook.currency': 'العملة',
  'invoiceLook.against': 'عن الفاتورة',
  'invoiceLook.logo.title': 'شعارك',
  'invoiceLook.logo.label': 'الشعار',
  'invoiceLook.logo.why': 'يُطبع أعلى كل فاتورة وكل إشعار دائن، في الصفحة وفي ملف PDF الذي يستلمه عميلك. ملف PNG أو JPEG حتى 1 ميغابايت؛ والشعار العريض على خلفية بيضاء أو شفافة يُطبع بأفضل شكل.',
  'invoiceLook.logo.none': 'لا يوجد شعار بعد. يُطبع اسم نشاطك التجاري مكانه.',
  'invoiceLook.logo.upload': 'رفع الشعار',
  'invoiceLook.logo.replace': 'استبدال الشعار',
  'invoiceLook.logo.remove': 'إزالة الشعار',
  'invoiceLook.logo.flash.saved': 'أصبح شعارك على فواتيرك.',
  'invoiceLook.logo.flash.removed': 'أُزيل الشعار من فواتيرك.',
  'invoiceLook.logo.flash.not_a_logo': 'هذا الملف ليس PNG أو JPEG يمكن طباعته على فاتورة. يُرجى حفظه بصيغة PNG أو JPEG عادية ثم إعادة المحاولة.',
  'invoiceLook.logo.flash.too_large': 'حجم هذا الملف أكبر من 1 ميغابايت. نسخة أصغر من شعارك تُطبع بالوضوح نفسه.',
  'invoiceLook.logo.flash.empty': 'لم يُختر أي ملف بعد.',
  'invoiceLook.logo.flash.failed': 'لم يكتمل الرفع. يُرجى إعادة المحاولة.',
};

export const INVOICE_LOOK_ES: Record<Key, string> = {
  'invoiceLook.reference': 'Referencia',
  'invoiceLook.currency': 'Moneda',
  'invoiceLook.against': 'Sobre la factura',
  'invoiceLook.logo.title': 'Tu logotipo',
  'invoiceLook.logo.label': 'Logotipo',
  'invoiceLook.logo.why': 'Se imprime en la parte superior de cada factura y nota de crédito, en la página y en el PDF que recibe tu cliente. PNG o JPEG de hasta 1 MB; un logotipo ancho sobre fondo blanco o transparente es el que mejor se imprime.',
  'invoiceLook.logo.none': 'Todavía no hay logotipo. En su lugar se imprime el nombre de tu negocio.',
  'invoiceLook.logo.upload': 'Subir logotipo',
  'invoiceLook.logo.replace': 'Cambiar logotipo',
  'invoiceLook.logo.remove': 'Quitar logotipo',
  'invoiceLook.logo.flash.saved': 'Tu logotipo ya está en tus facturas.',
  'invoiceLook.logo.flash.removed': 'El logotipo ya no está en tus facturas.',
  'invoiceLook.logo.flash.not_a_logo': 'Ese archivo no es un PNG o JPEG que una factura pueda imprimir. Guárdalo como PNG o JPEG estándar y vuelve a intentarlo.',
  'invoiceLook.logo.flash.too_large': 'Ese archivo pesa más de 1 MB. Una copia más pequeña de tu logotipo se imprime igual de nítida.',
  'invoiceLook.logo.flash.empty': 'Elige primero un archivo.',
  'invoiceLook.logo.flash.failed': 'La subida no terminó. Inténtalo de nuevo.',
};

export const INVOICE_LOOK_FR: Record<Key, string> = {
  'invoiceLook.reference': 'Référence',
  'invoiceLook.currency': 'Devise',
  'invoiceLook.against': 'Sur la facture',
  'invoiceLook.logo.title': 'Votre logo',
  'invoiceLook.logo.label': 'Logotype',
  'invoiceLook.logo.why': 'Imprimé en haut de chaque facture et de chaque avoir, sur la page et dans le PDF que reçoit votre client. Un PNG ou un JPEG d’1 Mo au plus ; un logo en largeur sur fond blanc ou transparent s’imprime le mieux.',
  'invoiceLook.logo.none': 'Pas encore de logo. Le nom de votre entreprise est imprimé à sa place.',
  'invoiceLook.logo.upload': 'Envoyer le logo',
  'invoiceLook.logo.replace': 'Remplacer le logo',
  'invoiceLook.logo.remove': 'Retirer le logo',
  'invoiceLook.logo.flash.saved': 'Votre logo figure sur vos factures.',
  'invoiceLook.logo.flash.removed': 'Le logo ne figure plus sur vos factures.',
  'invoiceLook.logo.flash.not_a_logo': 'Ce fichier n’est pas un PNG ou un JPEG qu’une facture peut imprimer. Enregistrez-le en PNG ou JPEG standard, puis réessayez.',
  'invoiceLook.logo.flash.too_large': 'Ce fichier dépasse 1 Mo. Une copie plus légère de votre logo s’imprime tout aussi nettement.',
  'invoiceLook.logo.flash.empty': 'Choisissez d’abord un fichier.',
  'invoiceLook.logo.flash.failed': 'L’envoi n’est pas allé au bout. Réessayez.',
};
