/**
 * The Inbox row's reason chip (the owner, 2026-12-14: "use those chips in multiple colours, same shade, same shape,
 * instead of just typing Asked"). A row that needs the owner says why in one short coloured chip, in the words of the
 * site's Inbox scene. The other reasons reuse words the app already has (buyers.badge.*, alerts.why.*). Translations are
 * Nomi's own; Arabic uses a noun phrase, so the reader is not gendered.
 */
export const INBOX_REASONS_EN = {
  'inbox.reason.draft': 'Reply waits for your Send',
  'inbox.reason.order': 'Order waits for your tap',
  'inbox.reason.handed': 'Handed to you',
} as const;

export const INBOX_REASONS_ZH: Record<keyof typeof INBOX_REASONS_EN, string> = {
  'inbox.reason.draft': '回复等你点发送',
  'inbox.reason.order': '订单等你确认',
  'inbox.reason.handed': '交给你处理',
};

export const INBOX_REASONS_AR: Record<keyof typeof INBOX_REASONS_EN, string> = {
  'inbox.reason.draft': 'ردّ بانتظار الضغط على إرسال',
  'inbox.reason.order': 'طلب شراء بانتظار موافقتك',
  'inbox.reason.handed': 'أُحيلت إليك',
};

export const INBOX_REASONS_ES: Record<keyof typeof INBOX_REASONS_EN, string> = {
  'inbox.reason.draft': 'La respuesta espera tu envío',
  'inbox.reason.order': 'El pedido espera tu visto bueno',
  'inbox.reason.handed': 'Pasada a ti',
};

export const INBOX_REASONS_FR: Record<keyof typeof INBOX_REASONS_EN, string> = {
  'inbox.reason.draft': 'Réponse en attente de votre envoi',
  'inbox.reason.order': 'Commande en attente de votre accord',
  'inbox.reason.handed': 'Confiée à vous',
};
