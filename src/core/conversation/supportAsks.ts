import type { FixedLanguage } from './gateLanguage.js';

/**
 * RULE 179 — WHAT SUPPORT ASKS FOR, IN FIXED WORDS (website support, block 3).
 *
 * Three sentences, said by rules and never written by the model, in every fixed language:
 *
 *   · ORDER_ASK — "where is my order?" with no order of the customer's on record, while the store's orders can be
 *     looked up (Shopify, switched on): the customer is asked for the order number and the e-mail on the order,
 *     instead of being handed to a person for something they can check themselves. Nothing of any order is said
 *     before both are given and match (block 5.5, `readOrderAsk`).
 *   · ORDER_ASK_EMAIL — an order number came with no e-mail, and none was given earlier in the conversation.
 *   · EMAIL_ASK — said after the hand-off sentence on the website chat when no e-mail of the customer's is known and
 *     the shop can send mail: a reply written after they closed the page then reaches them by e-mail.
 *
 * Each asks; none promises a time, a refund or a result. The Arabic addresses the customer in neither gender (rule 6):
 * the passive and «يُرجى». The Portuguese thanks as the team («Agradecemos»), never «Obrigado/a».
 */
export const ORDER_ASK: Readonly<Record<FixedLanguage, string>> = {
  en: 'I can look that up. Please send your order number (it starts with #) and the e-mail you used for the order.',
  zh: '我可以帮您查询。请发送您的订单号（以 # 开头）以及下单时使用的电子邮箱。',
  ar: 'يمكن التحقق من ذلك. يُرجى إرسال رقم الطلب (يبدأ بـ #) والبريد الإلكتروني المستخدم في الطلب.',
  es: 'Puedo consultarlo. Envíame el número de pedido (empieza por #) y el correo electrónico que usaste en el pedido.',
  fr: "Je peux vérifier. Envoyez-moi le numéro de commande (commençant par #) et l'adresse e-mail utilisée pour la commande.",
  pt: 'Posso verificar. Envie o número do pedido (começa com #) e o e-mail usado no pedido.',
};

export const ORDER_ASK_EMAIL: Readonly<Record<FixedLanguage, string>> = {
  en: 'Thanks. Please also send the e-mail you used for that order, so I can check it is yours.',
  zh: '谢谢。请再发送该订单使用的电子邮箱，以便确认是您的订单。',
  ar: 'شكرًا. يُرجى أيضًا إرسال البريد الإلكتروني المستخدم في هذا الطلب للتأكد من صاحبه.',
  es: 'Gracias. Envíame también el correo electrónico que usaste en ese pedido, para comprobar que es tuyo.',
  fr: "Merci. Envoyez-moi aussi l'adresse e-mail utilisée pour cette commande, afin de la confirmer.",
  pt: 'Agradecemos. Envie também o e-mail usado nesse pedido, para confirmar que é seu.',
};

export const EMAIL_ASK: Readonly<Record<FixedLanguage, string>> = {
  en: 'If you leave this page, write your e-mail here and the reply will reach you there too.',
  zh: '如果您要离开此页面，请在这里留下电子邮箱，回复也会发送到您的邮箱。',
  ar: 'عند مغادرة هذه الصفحة، يُرجى كتابة البريد الإلكتروني هنا ليصل الرد إليه أيضًا.',
  es: 'Si vas a salir de esta página, escribe aquí tu correo electrónico y la respuesta te llegará también allí.',
  fr: 'Si vous quittez cette page, écrivez ici votre adresse e-mail et la réponse vous y parviendra aussi.',
  pt: 'Se for sair desta página, escreva aqui o seu e-mail e a resposta chegará lá também.',
};

/** The hand-off sentence, and on the website chat with no e-mail known and a way to mail, the ask for one after it. */
export function withEmailAsk(handoff: string, l: FixedLanguage, o: { readonly channel: string | null | undefined; readonly hasEmail: boolean; readonly canMail: boolean }): string {
  return o.channel === 'web_chat' && !o.hasEmail && o.canMail ? `${handoff} ${EMAIL_ASK[l]}` : handoff;
}

/**
 * Rule 179 — the e-mail that carries replies a website-chat customer did not see before leaving. Sent from the shop's
 * own mailbox (the owner, 2026-12-14), in the customer's language, in the shop's name: the replies as they were
 * written, then the way back to the same conversation. Nothing says who made the chat.
 */
const MAIL_WORDS: Readonly<Record<FixedLanguage, { readonly subject: (shop: string) => string; readonly lead: (shop: string) => string; readonly back: string }>> = {
  en: { subject: (s) => `${s} replied to your message`, lead: (s) => `${s} replied after you left the chat:`, back: 'Continue the conversation:' },
  zh: { subject: (s) => `${s} 回复了您的消息`, lead: (s) => `您离开聊天后，${s} 回复了：`, back: '继续对话：' },
  ar: { subject: (s) => `ردّ من ${s} على الرسالة`, lead: (s) => `وصل ردّ من ${s} بعد مغادرة المحادثة:`, back: 'متابعة المحادثة:' },
  es: { subject: (s) => `${s} respondió a tu mensaje`, lead: (s) => `${s} respondió después de que salieras del chat:`, back: 'Continúa la conversación:' },
  fr: { subject: (s) => `${s} a répondu à votre message`, lead: (s) => `${s} a répondu après votre départ du chat :`, back: 'Poursuivre la conversation :' },
  pt: { subject: (s) => `${s} respondeu à sua mensagem`, lead: (s) => `${s} respondeu depois que você saiu do chat:`, back: 'Continue a conversa:' },
};

export function replyMail(l: FixedLanguage, shop: string, lines: readonly string[], link: string | null): { readonly subject: string; readonly text: string } {
  const w = MAIL_WORDS[l];
  const body = [w.lead(shop), '', ...lines.flatMap((x) => [x.trim(), '']), ...(link ? [w.back, link] : [])];
  return { subject: w.subject(shop).replace(/[\r\n]+/g, ' '), text: body.join('\n').trimEnd() };
}
