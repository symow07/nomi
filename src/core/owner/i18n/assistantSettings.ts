/**
 * Rule 158 (the owner, 2026-12-10) — the assistant's setup lives in the Settings window. These are the one line under
 * each of its rows on the Settings menu. Every line here is queued for a native read (docs/product/NATIVE-REVIEW-UI.md).
 */
export const ASSISTANT_SETTINGS_EN = {
  'settings.desc.goLive': 'What is left before it answers your customers, and the switch to stop it',
  'settings.desc.permissions': 'Which replies go out without you, and which wait for your OK',
  'settings.desc.identity': 'How it sounds when it writes to your customers',
  'settings.desc.activity': 'Everything it did, day by day',
  'settings.desc.knowledge': 'What it knows about your shop, and what it was asked and could not answer',
  'settings.desc.firstLook': 'See the replies it would write to your own messages',
  'settings.desc.selling': 'Payment, delivery, returns and the other ways you sell',
  'settings.desc.promises': 'What it may promise, and the words it never uses',
  'settings.desc.prices': 'Lowest prices, discounts, and which prices come to you',
  'settings.desc.procedures': 'Steps it follows for a request, one after another',
  'settings.desc.topics': 'Subjects it always hands to you',
  'settings.desc.checks': 'Check that a change did not break an answer it gave before',
  'settings.desc.practice': 'Write to it as a customer would; nothing is sent',
  'settings.desc.ask': 'Ask one question and see its answer',
} as const;

export const ASSISTANT_SETTINGS_ZH: Readonly<Record<keyof typeof ASSISTANT_SETTINGS_EN, string>> = {
  'settings.desc.goLive': '回复客户前还剩哪些步骤，以及停止回复的开关',
  'settings.desc.permissions': '哪些回复不经你直接发出，哪些等你确认',
  'settings.desc.identity': '给客户写信时的语气',
  'settings.desc.activity': '做过的每件事，按天列出',
  'settings.desc.knowledge': '关于你店铺的知识，以及被问到却答不上的问题',
  'settings.desc.firstLook': '看看你自己的消息会得到怎样的回复',
  'settings.desc.selling': '付款、配送、退货以及你的其他销售方式',
  'settings.desc.promises': '可以承诺什么，以及从不使用的词',
  'settings.desc.prices': '最低价、折扣，以及哪些价格交给你',
  'settings.desc.procedures': '处理请求时依次遵循的步骤',
  'settings.desc.topics': '总是交给你处理的话题',
  'settings.desc.checks': '确认改动没有破坏以前给出的回答',
  'settings.desc.practice': '像客户一样写一条消息，不会发出任何内容',
  'settings.desc.ask': '问一个问题，看看会怎样回答',
};

export const ASSISTANT_SETTINGS_AR: Readonly<Record<keyof typeof ASSISTANT_SETTINGS_EN, string>> = {
  'settings.desc.goLive': 'ما تبقّى قبل أن يجيب عملاءك، ومفتاح إيقافه',
  'settings.desc.permissions': 'أي الردود تُرسل من دونك، وأيها ينتظر موافقتك',
  'settings.desc.identity': 'نبرته حين يكتب إلى عملائك',
  'settings.desc.activity': 'كل ما فعله، يومًا بيوم',
  'settings.desc.knowledge': 'ما يعرفه عن متجرك، وما سُئل عنه ولم يستطع الإجابة',
  'settings.desc.firstLook': 'شاهد الردود التي سيكتبها على رسائلك أنت',
  'settings.desc.selling': 'الدفع والتوصيل والإرجاع وطرق البيع الأخرى',
  'settings.desc.promises': 'ما يجوز له أن يعد به، والكلمات التي لا يستعملها أبدًا',
  'settings.desc.prices': 'أدنى الأسعار والخصومات، وأي الأسعار تعود إليك',
  'settings.desc.procedures': 'خطوات يتبعها لطلب ما، واحدة بعد أخرى',
  'settings.desc.topics': 'مواضيع يحيلها إليك دائمًا',
  'settings.desc.checks': 'تأكّد أن التعديل لم يُفسد إجابة قدّمها من قبل',
  'settings.desc.practice': 'اكتب إليه كما يكتب العميل؛ لا يُرسل شيء',
  'settings.desc.ask': 'اطرح سؤالًا واحدًا وشاهد إجابته',
};

export const ASSISTANT_SETTINGS_ES: Readonly<Record<keyof typeof ASSISTANT_SETTINGS_EN, string>> = {
  'settings.desc.goLive': 'Lo que falta antes de que responda a tus clientes, y el interruptor para pararlo',
  'settings.desc.permissions': 'Qué respuestas salen sin ti y cuáles esperan tu visto bueno',
  'settings.desc.identity': 'Cómo suena cuando escribe a tus clientes',
  'settings.desc.activity': 'Todo lo que hizo, día a día',
  'settings.desc.knowledge': 'Lo que sabe de tu tienda y lo que le preguntaron sin saber responder',
  'settings.desc.firstLook': 'Mira las respuestas que daría a tus propios mensajes',
  'settings.desc.selling': 'Pago, envío, devoluciones y tus otras formas de vender',
  'settings.desc.promises': 'Lo que puede prometer y las palabras que nunca usa',
  'settings.desc.prices': 'Precios mínimos, descuentos y qué precios pasan a ti',
  'settings.desc.procedures': 'Pasos que sigue ante una petición, uno tras otro',
  'settings.desc.topics': 'Temas que siempre te pasa a ti',
  'settings.desc.checks': 'Comprueba que un cambio no estropeó una respuesta que ya daba',
  'settings.desc.practice': 'Escríbele como lo haría un cliente; no se envía nada',
  'settings.desc.ask': 'Haz una pregunta y mira su respuesta',
};

export const ASSISTANT_SETTINGS_FR: Readonly<Record<keyof typeof ASSISTANT_SETTINGS_EN, string>> = {
  'settings.desc.goLive': 'Ce qui reste avant les premières réponses à vos clients, et l’interrupteur pour tout arrêter',
  'settings.desc.permissions': 'Les réponses qui partent sans vous, et celles qui attendent votre accord',
  'settings.desc.identity': 'Le ton des messages à vos clients',
  'settings.desc.activity': 'Tout ce qui a été fait, jour par jour',
  'settings.desc.knowledge': 'Ce qui est su de votre boutique, et les questions restées sans réponse',
  'settings.desc.firstLook': 'Voyez les réponses qui seraient écrites à vos propres messages',
  'settings.desc.selling': 'Paiement, livraison, retours et vos autres façons de vendre',
  'settings.desc.promises': 'Ce qui peut être promis, et les mots jamais employés',
  'settings.desc.prices': 'Prix les plus bas, remises, et les prix qui vous reviennent',
  'settings.desc.procedures': 'Les étapes suivies pour une demande, l’une après l’autre',
  'settings.desc.topics': 'Les sujets qui vous reviennent toujours',
  'settings.desc.checks': 'Vérifiez qu’un changement n’a pas abîmé une réponse déjà donnée',
  'settings.desc.practice': 'Écrivez comme un client ; rien n’est envoyé',
  'settings.desc.ask': 'Posez une question et voyez la réponse',
};
