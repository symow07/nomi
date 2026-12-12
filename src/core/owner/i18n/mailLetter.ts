/**
 * Rule 169 (2026-12-12) — Nomi's own e-mails as designed letters (the owner: "we need to customize the emails"). The
 * few words the letter adds to what each mail already says: a button's fallback label, the morning summary's tiles and
 * the sign-in code's heading. Translations are Nomi's own, queued for a native read in docs/product/NATIVE-REVIEW-UI.md.
 */
export const MAIL_LETTER_EN = {
  'mail.open': 'Open the link',
  'mail.code.title': 'Your sign-in code',
  'mail.tile.waiting': 'Waiting for you',
  'mail.tile.quiet': 'Went quiet',
  'mail.tile.sold': 'Orders yesterday',
} as const;

export const MAIL_LETTER_ZH: Record<keyof typeof MAIL_LETTER_EN, string> = {
  'mail.open': '打开链接',
  'mail.code.title': '你的登录验证码',
  'mail.tile.waiting': '等你处理',
  'mail.tile.quiet': '不再回复',
  'mail.tile.sold': '昨天的订单',
};

export const MAIL_LETTER_AR: Record<keyof typeof MAIL_LETTER_EN, string> = {
  'mail.open': 'فتح الرابط',
  'mail.code.title': 'رمز تسجيل الدخول',
  'mail.tile.waiting': 'بانتظار ردّك',
  'mail.tile.quiet': 'توقّفوا عن الرد',
  'mail.tile.sold': 'طلبات الأمس',
};

export const MAIL_LETTER_ES: Record<keyof typeof MAIL_LETTER_EN, string> = {
  'mail.open': 'Abrir el enlace',
  'mail.code.title': 'Tu código de acceso',
  'mail.tile.waiting': 'Esperan tu respuesta',
  'mail.tile.quiet': 'Dejaron de responder',
  'mail.tile.sold': 'Pedidos de ayer',
};

export const MAIL_LETTER_FR: Record<keyof typeof MAIL_LETTER_EN, string> = {
  'mail.open': 'Ouvrir le lien',
  'mail.code.title': 'Votre code de connexion',
  'mail.tile.waiting': 'Attendent votre réponse',
  'mail.tile.quiet': 'Ne répondent plus',
  'mail.tile.sold': 'Commandes d’hier',
};
