/**
 * Rule 179 (website support, block 3; the owner, 2026-12-14) — the brief a person reads when a conversation is handed
 * to them, and on Settings › Channels › Your website whether a reply reaches a customer who left (from the shop's own
 * mailbox only). Translations are Nomi's own, queued for a native read in docs/product/NATIVE-REVIEW-UI.md.
 */
export const WEBSITE_SUPPORT_EN = {
  'brief.title': 'Brief',
  'brief.asked': 'Asked',
  'brief.order': 'Order',
  'brief.order.checked': 'matches the e-mail on it',
  'brief.order.unchecked': 'not checked',
  'brief.page': 'Wrote from',
  'brief.email': 'E-mail',
  'brief.email.yes': 'given: your reply reaches them even after they leave',
  'brief.email.no': 'not given: your reply waits in the chat',
  'ws.mail.h': 'Replies after a customer leaves',
  'ws.mail.on': 'When a customer leaves before a reply, the chat asks for their e-mail, and replies they did not see are sent from {address}.',
  'ws.mail.off': 'Replies stay in the chat. Connect your e-mail so a reply written after a customer left reaches them from your own address.',
  'ws.mail.connect': 'Connect your e-mail',
};

export const WEBSITE_SUPPORT_ZH: Record<keyof typeof WEBSITE_SUPPORT_EN, string> = {
  'brief.title': '摘要',
  'brief.asked': '问题',
  'brief.order': '订单',
  'brief.order.checked': '与订单上的电子邮箱一致',
  'brief.order.unchecked': '未核对',
  'brief.page': '发送页面',
  'brief.email': '电子邮箱',
  'brief.email.yes': '已留下：顾客离开后也能收到您的回复',
  'brief.email.no': '未留下：您的回复留在聊天中',
  'ws.mail.h': '顾客离开后的回复',
  'ws.mail.on': '顾客在收到回复前离开时，聊天会请对方留下电子邮箱，未看到的回复将从 {address} 发出。',
  'ws.mail.off': '回复只留在聊天中。连接您的电子邮箱后，顾客离开后写的回复会从您自己的地址发给对方。',
  'ws.mail.connect': '连接电子邮箱',
};

export const WEBSITE_SUPPORT_AR: Record<keyof typeof WEBSITE_SUPPORT_EN, string> = {
  'brief.title': 'ملخّص',
  'brief.asked': 'السؤال',
  'brief.order': 'الطلب',
  'brief.order.checked': 'مطابق للبريد الإلكتروني المسجّل عليه',
  'brief.order.unchecked': 'دون تحقّق',
  'brief.page': 'صفحة الإرسال',
  'brief.email': 'البريد الإلكتروني',
  'brief.email.yes': 'مُسجَّل: يصل الرد حتى بعد المغادرة',
  'brief.email.no': 'غير مُسجَّل: يبقى الرد في المحادثة',
  'ws.mail.h': 'الردود بعد مغادرة العميل',
  'ws.mail.on': 'عند مغادرة العميل قبل الرد، تطلب المحادثة بريده الإلكتروني، وتُرسَل الردود غير المقروءة من {address}.',
  'ws.mail.off': 'تبقى الردود في المحادثة. ربط البريد الإلكتروني يتيح وصول الرد المكتوب بعد مغادرة العميل من عنوانك.',
  'ws.mail.connect': 'ربط البريد الإلكتروني',
};

export const WEBSITE_SUPPORT_ES: Record<keyof typeof WEBSITE_SUPPORT_EN, string> = {
  'brief.title': 'Resumen',
  'brief.asked': 'Preguntó',
  'brief.order': 'Pedido',
  'brief.order.checked': 'coincide con el correo del pedido',
  'brief.order.unchecked': 'sin comprobar',
  'brief.page': 'Escribió desde',
  'brief.email': 'Correo',
  'brief.email.yes': 'dado: tu respuesta le llega aunque se haya ido',
  'brief.email.no': 'no dado: tu respuesta espera en el chat',
  'ws.mail.h': 'Respuestas cuando el cliente ya se fue',
  'ws.mail.on': 'Si un cliente se va antes de recibir respuesta, el chat le pide su correo, y las respuestas que no vio salen desde {address}.',
  'ws.mail.off': 'Las respuestas se quedan en el chat. Conecta tu correo para que una respuesta escrita cuando el cliente ya se fue le llegue desde tu propia dirección.',
  'ws.mail.connect': 'Conectar tu correo',
};

export const WEBSITE_SUPPORT_FR: Record<keyof typeof WEBSITE_SUPPORT_EN, string> = {
  'brief.title': 'Résumé',
  'brief.asked': 'Question',
  'brief.order': 'Commande',
  'brief.order.checked': 'correspond à l’e-mail de la commande',
  'brief.order.unchecked': 'non vérifiée',
  'brief.page': 'Écrit depuis',
  'brief.email': 'Adresse e-mail',
  'brief.email.yes': 'donnée : votre réponse arrive même après le départ du client',
  'brief.email.no': 'non donnée : votre réponse attend dans le chat',
  'ws.mail.h': 'Réponses après le départ d’un client',
  'ws.mail.on': 'Si un client part avant une réponse, le chat demande son e-mail, et les réponses non vues partent de {address}.',
  'ws.mail.off': 'Les réponses restent dans le chat. Connectez votre e-mail pour qu’une réponse écrite après le départ d’un client lui parvienne depuis votre propre adresse.',
  'ws.mail.connect': 'Connecter votre e-mail',
};
