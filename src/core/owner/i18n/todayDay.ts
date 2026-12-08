/**
 * Today, the approved design (rule 147; 2026-12-08) — the lead sentence, the day's band and its line, "Needs you" and
 * Copilot's box. A business's customer is a customer; the assistant is its name or "your assistant"; nobody is
 * gendered. Translations are Nomi's own, queued for a native read in docs/NATIVE-REVIEW-UI.md.
 */
type Forms = Record<string, string>;
/** A counted sentence in every plural form (`tn`): a language fills the forms it does not use with its `other`. */
const counted = (base: string, one: string, other: string, forms: Partial<Record<'zero' | 'two' | 'few' | 'many', string>> = {}): Forms => ({
  [`${base}.zero`]: forms.zero ?? other, [`${base}.one`]: one, [`${base}.two`]: forms.two ?? other,
  [`${base}.few`]: forms.few ?? other, [`${base}.many`]: forms.many ?? other, [`${base}.other`]: other,
});

export const TODAY_DAY_EN = {
  ...counted('day.lead.waiting', '{n} person is waiting for you.', '{n} people are waiting for you.'),
  'day.lead.clear': 'Nobody is waiting for you.',
  ...counted('day.lead.answered', '{name} answered {n} conversation today.', '{name} answered {n} conversations today.'),
  'day.cap': '{name} today',
  ...counted('day.answered', 'conversation answered', 'conversations answered'),
  ...counted('day.wrote', 'of {n} customer who wrote', 'of {n} customers who wrote'),
  'day.more': '{n} more than yesterday by this hour',
  'day.fewer': '{n} fewer than yesterday by this hour',
  'day.same': 'The same as yesterday by this hour',
  'day.still': 'Nothing answered yet today. When {name} answers a customer, the day is drawn here.',
  'day.chart.label': 'Conversations answered through the day, today against yesterday',
  'day.legend.today': 'Today',
  'day.legend.yesterday': 'Yesterday',
  'day.legend.handed': 'Handed to a person',
  'day.needs': 'Needs you',
  'day.ask': 'Ask about your business',
} as const;

export const TODAY_DAY_ZH: Record<keyof typeof TODAY_DAY_EN, string> = {
  ...counted('day.lead.waiting', '有 {n} 位客户在等你。', '有 {n} 位客户在等你。'),
  'day.lead.clear': '没有人在等你。',
  ...counted('day.lead.answered', '{name}今天回复了 {n} 个对话。', '{name}今天回复了 {n} 个对话。'),
  'day.cap': '{name}的今天',
  ...counted('day.answered', '个对话已回复', '个对话已回复'),
  ...counted('day.wrote', '共 {n} 位客户来信', '共 {n} 位客户来信'),
  'day.more': '比昨天同一时间多 {n} 个',
  'day.fewer': '比昨天同一时间少 {n} 个',
  'day.same': '与昨天同一时间持平',
  'day.still': '今天还没有回复任何对话。{name}回复客户后，这里会画出这一天。',
  'day.chart.label': '一天中已回复的对话，今天与昨天对比',
  'day.legend.today': '今天',
  'day.legend.yesterday': '昨天',
  'day.legend.handed': '已转给真人',
  'day.needs': '需要你处理',
  'day.ask': '问问你的生意',
} as Record<keyof typeof TODAY_DAY_EN, string>;

export const TODAY_DAY_AR: Record<keyof typeof TODAY_DAY_EN, string> = {
  ...counted('day.lead.waiting', 'شخص واحد في انتظارك.', '{n} شخص في انتظارك.', { two: 'شخصان في انتظارك.', few: '{n} أشخاص في انتظارك.', many: '{n} شخصًا في انتظارك.' }),
  'day.lead.clear': 'لا أحد في انتظارك.',
  ...counted('day.lead.answered', 'محادثات تلقّت ردًّا من {name} اليوم: {n}.', 'محادثات تلقّت ردًّا من {name} اليوم: {n}.'),
  'day.cap': 'يوم {name}',
  ...counted('day.answered', 'محادثة تلقّت ردًّا', 'محادثة تلقّت ردًّا', { two: 'محادثتان تلقّتا ردًّا', few: 'محادثات تلقّت ردًّا' }),
  ...counted('day.wrote', 'من أصل عميل واحد راسلك', 'من أصل {n} عميل راسلوك', { two: 'من أصل عميلين راسلاك', few: 'من أصل {n} عملاء راسلوك', many: 'من أصل {n} عميلًا راسلوك' }),
  'day.more': 'أكثر من أمس حتى هذه الساعة بـ {n}',
  'day.fewer': 'أقل من أمس حتى هذه الساعة بـ {n}',
  'day.same': 'مثل أمس حتى هذه الساعة',
  'day.still': 'لا ردود اليوم حتى الآن. عندما يصل ردّ من {name} إلى عميل، يُرسم اليوم هنا.',
  'day.chart.label': 'المحادثات التي تلقّت ردًّا خلال اليوم، اليوم مقابل أمس',
  'day.legend.today': 'اليوم',
  'day.legend.yesterday': 'أمس',
  'day.legend.handed': 'حُوّلت إلى شخص',
  'day.needs': 'بانتظارك',
  'day.ask': 'اسأل عن عملك',
} as Record<keyof typeof TODAY_DAY_EN, string>;

export const TODAY_DAY_ES: Record<keyof typeof TODAY_DAY_EN, string> = {
  ...counted('day.lead.waiting', '{n} persona te espera.', '{n} personas te esperan.'),
  'day.lead.clear': 'Nadie te espera.',
  ...counted('day.lead.answered', '{name} respondió {n} conversación hoy.', '{name} respondió {n} conversaciones hoy.'),
  'day.cap': '{name}, hoy',
  ...counted('day.answered', 'conversación respondida', 'conversaciones respondidas'),
  ...counted('day.wrote', 'de {n} cliente que escribió', 'de {n} clientes que escribieron'),
  'day.more': '{n} más que ayer a esta hora',
  'day.fewer': '{n} menos que ayer a esta hora',
  'day.same': 'Igual que ayer a esta hora',
  'day.still': 'Hoy aún no hay respuestas. Cuando {name} responda a un cliente, el día se dibuja aquí.',
  'day.chart.label': 'Conversaciones respondidas a lo largo del día, hoy frente a ayer',
  'day.legend.today': 'Hoy',
  'day.legend.yesterday': 'Ayer',
  'day.legend.handed': 'Pasó a una persona',
  'day.needs': 'Te necesitan',
  'day.ask': 'Pregunta sobre tu negocio',
} as Record<keyof typeof TODAY_DAY_EN, string>;

export const TODAY_DAY_FR: Record<keyof typeof TODAY_DAY_EN, string> = {
  ...counted('day.lead.waiting', '{n} personne vous attend.', '{n} personnes vous attendent.'),
  'day.lead.clear': 'Personne ne vous attend.',
  ...counted('day.lead.answered', "{name} a répondu à {n} conversation aujourd'hui.", "{name} a répondu à {n} conversations aujourd'hui."),
  'day.cap': "{name}, aujourd'hui",
  ...counted('day.answered', 'conversation avec réponse', 'conversations avec réponse'),
  ...counted('day.wrote', 'sur {n} client qui a écrit', 'sur {n} clients qui ont écrit'),
  'day.more': "{n} de plus qu'hier à cette heure",
  'day.fewer': "{n} de moins qu'hier à cette heure",
  'day.same': "Comme hier à cette heure",
  'day.still': "Aucune réponse pour l'instant aujourd'hui. Quand {name} répondra à un client, la journée se dessinera ici.",
  'day.chart.label': "Conversations avec réponse au fil de la journée, aujourd'hui face à hier",
  'day.legend.today': "Aujourd'hui",
  'day.legend.yesterday': 'Hier',
  'day.legend.handed': 'Passée à une personne',
  'day.needs': 'Besoin de vous',
  'day.ask': 'Posez une question sur votre activité',
} as Record<keyof typeof TODAY_DAY_EN, string>;
