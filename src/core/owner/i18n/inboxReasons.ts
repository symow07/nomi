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
