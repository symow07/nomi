/**
 * Rule 182 (website support, block 5; the owner, 2026-12-12) — putting the chat on a site in one step (the WordPress
 * plugin, the Shopify theme's app embed where this installation has the app), and the shop's outside helpdesk: the
 * field, what the page says about it, and the words of the mail a hand-off sends it. Translations are Nomi's own,
 * queued for a native read in docs/product/NATIVE-REVIEW-UI.md.
 */
export const WEBSITE_INSTALLS_EN = {
  'ws.install.wordpress.get': 'Download the plugin',
  'ws.install.shopify.embed': 'Turn on in your theme',
  'ws.install.shopify.embedHow': 'Press "Turn on in your theme", paste this chat address into the Website chat embed, and save. Or paste the line by hand as below.',
  'ws.helpdesk': 'Helpdesk address',
  'ws.helpdesk.desc': 'Where your helpdesk takes new tickets by e-mail. A customer handed to your team also goes there, and a reply from it is shown in the chat. Empty: the Inbox only.',
  'ws.err.helpdeskNotAddress': 'Write one e-mail address, such as support@yourshop.com.',
  'ws.helpdesk.on': 'Customers handed to your team also go to {address} as tickets, sent from {mailbox}. A reply from it is shown to the customer in the chat.',
  'ws.helpdesk.noMailbox': 'Customers handed to your team go to {address} once your e-mail is connected: tickets are sent from your own address.',
  'helpdesk.mail.subject': 'Website chat: {customer}',
  'helpdesk.mail.someone': 'a customer',
  'helpdesk.mail.lead': 'The website chat of {shop} handed this customer to your team.',
  'helpdesk.mail.brief': 'Brief',
  'helpdesk.mail.conversation': 'Conversation',
  'helpdesk.mail.customer': 'Customer',
} as const;

export const WEBSITE_INSTALLS_ZH: Record<keyof typeof WEBSITE_INSTALLS_EN, string> = {
  'ws.install.wordpress.get': '下载插件',
  'ws.install.shopify.embed': '在模板中开启',
  'ws.install.shopify.embedHow': '点击“在模板中开启”，把这个聊天地址贴到“网站聊天”嵌入项中，然后保存。也可以按下面的方法手动粘贴这一行。',
  'ws.helpdesk': '客服工单邮箱',
  'ws.helpdesk.desc': '您的客服平台通过电子邮件接收新工单的地址。转给团队的客户也会发到这里，客服平台的回复会显示在聊天中。留空：只进收件箱。',
  'ws.err.helpdeskNotAddress': '请填写一个电子邮箱地址，例如 support@yourshop.com。',
  'ws.helpdesk.on': '转给团队的客户也会以工单形式发到 {address}，从 {mailbox} 发出。客服平台的回复会显示在客户的聊天中。',
  'ws.helpdesk.noMailbox': '连接电子邮箱后，转给团队的客户会发到 {address}：工单从您自己的地址发出。',
  'helpdesk.mail.subject': '网站聊天：{customer}',
  'helpdesk.mail.someone': '一位客户',
  'helpdesk.mail.lead': '{shop} 的网站聊天把这位客户转给了您的团队。',
  'helpdesk.mail.brief': '概要',
  'helpdesk.mail.conversation': '对话',
  'helpdesk.mail.customer': '客户',
};

export const WEBSITE_INSTALLS_AR: Record<keyof typeof WEBSITE_INSTALLS_EN, string> = {
  'ws.install.wordpress.get': 'تنزيل الإضافة',
  'ws.install.shopify.embed': 'التفعيل في القالب',
  'ws.install.shopify.embedHow': 'الضغط على «التفعيل في القالب»، ثم لصق عنوان الدردشة هذا في عنصر دردشة الموقع، ثم الحفظ. أو لصق السطر يدويًا كما في الأسفل.',
  'ws.helpdesk': 'عنوان مكتب الدعم',
  'ws.helpdesk.desc': 'العنوان الذي يستقبل عليه مكتب الدعم التذاكر الجديدة بالبريد. العميل المحوَّل إلى الفريق يُرسَل إليه أيضًا، والرد منه يظهر في الدردشة. فارغ: صندوق الوارد فقط.',
  'ws.err.helpdeskNotAddress': 'يُرجى كتابة عنوان بريد إلكتروني واحد، مثل support@yourshop.com.',
  'ws.helpdesk.on': 'العملاء المحوَّلون إلى الفريق يُرسَلون أيضًا إلى {address} كتذاكر، من {mailbox}. والرد من مكتب الدعم يظهر للعميل في الدردشة.',
  'ws.helpdesk.noMailbox': 'يُرسَل العملاء المحوَّلون إلى الفريق إلى {address} بعد ربط البريد: التذاكر تخرج من عنوانك الخاص.',
  'helpdesk.mail.subject': 'دردشة الموقع: {customer}',
  'helpdesk.mail.someone': 'عميل',
  'helpdesk.mail.lead': 'حوّلت دردشة موقع {shop} هذا العميل إلى فريقك.',
  'helpdesk.mail.brief': 'ملخص',
  'helpdesk.mail.conversation': 'المحادثة',
  'helpdesk.mail.customer': 'العميل',
};

export const WEBSITE_INSTALLS_ES: Record<keyof typeof WEBSITE_INSTALLS_EN, string> = {
  'ws.install.wordpress.get': 'Descargar el plugin',
  'ws.install.shopify.embed': 'Activar en tu tema',
  'ws.install.shopify.embedHow': 'Pulsa «Activar en tu tema», pega esta dirección del chat en el bloque Chat del sitio y guarda. O pega la línea a mano como se indica abajo.',
  'ws.helpdesk': 'Dirección del helpdesk',
  'ws.helpdesk.desc': 'Donde tu helpdesk recibe tickets nuevos por correo. Un cliente pasado a tu equipo también llega ahí, y su respuesta se muestra en el chat. Vacío: solo la bandeja de entrada.',
  'ws.err.helpdeskNotAddress': 'Escribe una sola dirección de correo, como support@yourshop.com.',
  'ws.helpdesk.on': 'Los clientes pasados a tu equipo también llegan a {address} como tickets, enviados desde {mailbox}. Su respuesta se muestra al cliente en el chat.',
  'ws.helpdesk.noMailbox': 'Los clientes pasados a tu equipo llegarán a {address} cuando conectes tu correo: los tickets salen de tu propia dirección.',
  'helpdesk.mail.subject': 'Chat del sitio: {customer}',
  'helpdesk.mail.someone': 'un cliente',
  'helpdesk.mail.lead': 'El chat del sitio de {shop} pasó este cliente a tu equipo.',
  'helpdesk.mail.brief': 'Resumen',
  'helpdesk.mail.conversation': 'Conversación',
  'helpdesk.mail.customer': 'Cliente',
};

export const WEBSITE_INSTALLS_FR: Record<keyof typeof WEBSITE_INSTALLS_EN, string> = {
  'ws.install.wordpress.get': "Télécharger l'extension",
  'ws.install.shopify.embed': 'Activer dans votre thème',
  'ws.install.shopify.embedHow': "Cliquez sur « Activer dans votre thème », collez cette adresse du chat dans l'intégration Chat du site, puis enregistrez. Ou collez la ligne à la main comme ci-dessous.",
  'ws.helpdesk': 'Adresse du service client',
  'ws.helpdesk.desc': "L'adresse où votre outil de support reçoit les nouveaux tickets par e-mail. Un client confié à votre équipe y est aussi envoyé, et la réponse s'affiche dans le chat. Vide : la boîte de réception seule.",
  'ws.err.helpdeskNotAddress': 'Saisissez une seule adresse e-mail, par exemple support@yourshop.com.',
  'ws.helpdesk.on': "Les clients confiés à votre équipe partent aussi vers {address} sous forme de tickets, envoyés depuis {mailbox}. La réponse s'affiche pour le client dans le chat.",
  'ws.helpdesk.noMailbox': 'Les clients confiés à votre équipe partiront vers {address} une fois votre e-mail connecté : les tickets partent de votre propre adresse.',
  'helpdesk.mail.subject': 'Chat du site : {customer}',
  'helpdesk.mail.someone': 'un client',
  'helpdesk.mail.lead': 'Le chat du site de {shop} a confié ce client à votre équipe.',
  'helpdesk.mail.brief': 'Résumé',
  'helpdesk.mail.conversation': 'Échanges',
  'helpdesk.mail.customer': 'Client',
};
