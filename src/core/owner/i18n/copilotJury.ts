/**
 * Jury fixes, thread H (Copilot), 2026-12-07: H1 (answers from knowledge and past replies, "Add to reply"), H2
 * (answered from records, no cost), H3 (Copilot's own allowance, what each answer cost). Every line here is queued for a
 * native read (docs/NATIVE-REVIEW-UI.md).
 */
export const COPILOT_JURY_EN = {
  'advisor.none.knowledgeAbout': 'Nothing you have taught answers that yet.',
  'advisor.none.toldBefore': "No recent reply mentions that.",
  'advisor.k.taught': '{label}: {fact}',
  'advisor.k.told': 'To {name} on {date}: “{text}”',
  'copilotCost.free': 'Answered from your records, so it used no credits. Copilot has {left} of {cap} credits left today.',
  'copilotCost.one': 'This answer used 1 credit. Copilot has {left} of {cap} left today.',
  'copilotCost.other': 'This answer used {n} credits. Copilot has {left} of {cap} left today.',
  'inbox.tools.addToReply': 'Add to reply',
  'inbox.tools.answerSources': 'Where this comes from',
} as const;

type Key = keyof typeof COPILOT_JURY_EN;

export const COPILOT_JURY_ZH: Record<Key, string> = {
  'advisor.none.knowledgeAbout': '你教过的内容里还没有能回答这个问题的。',
  'advisor.none.toldBefore': "最近的回复里没有提到这个。",
  'advisor.k.taught': '{label}：{fact}',
  'advisor.k.told': '{date} 回复 {name}：“{text}”',
  'copilotCost.free': '这个回答来自你的记录，没有用掉额度。Copilot 今天还剩 {left} / {cap} 个额度。',
  'copilotCost.one': '这个回答用了 1 个额度。Copilot 今天还剩 {left} / {cap} 个。',
  'copilotCost.other': '这个回答用了 {n} 个额度。Copilot 今天还剩 {left} / {cap} 个。',
  'inbox.tools.addToReply': '加到回复里',
  'inbox.tools.answerSources': '出处',
};

export const COPILOT_JURY_AR: Record<Key, string> = {
  'advisor.none.knowledgeAbout': 'لا شيء مما عُلِّم يجيب عن هذا بعد.',
  'advisor.none.toldBefore': "لا رد حديث يذكر ذلك.",
  'advisor.k.taught': '{label}: {fact}',
  'advisor.k.told': 'إلى {name} في {date}: «{text}»',
  'copilotCost.free': 'الإجابة من سجلاتك، فلم تستهلك أي رصيد. المتبقي لـ Copilot اليوم {left} من {cap}.',
  'copilotCost.one': 'استهلكت هذه الإجابة وحدة رصيد واحدة. المتبقي لـ Copilot اليوم {left} من {cap}.',
  'copilotCost.other': 'استهلكت هذه الإجابة {n} وحدات رصيد. المتبقي لـ Copilot اليوم {left} من {cap}.',
  'inbox.tools.addToReply': 'إضافة إلى الرد',
  'inbox.tools.answerSources': 'المصدر',
};

export const COPILOT_JURY_ES: Record<Key, string> = {
  'advisor.none.knowledgeAbout': 'Nada de lo que has enseñado responde a eso todavía.',
  'advisor.none.toldBefore': "Ninguna respuesta reciente menciona eso.",
  'advisor.k.taught': '{label}: {fact}',
  'advisor.k.told': 'A {name} el {date}: «{text}»',
  'copilotCost.free': 'Respondido con tus registros, así que no usó créditos. A Copilot le quedan {left} de {cap} créditos hoy.',
  'copilotCost.one': 'Esta respuesta usó 1 crédito. A Copilot le quedan {left} de {cap} hoy.',
  'copilotCost.other': 'Esta respuesta usó {n} créditos. A Copilot le quedan {left} de {cap} hoy.',
  'inbox.tools.addToReply': 'Añadir a la respuesta',
  'inbox.tools.answerSources': 'De dónde sale',
};

export const COPILOT_JURY_FR: Record<Key, string> = {
  'advisor.none.knowledgeAbout': 'Rien de ce que vous avez appris ne répond encore à cela.',
  'advisor.none.toldBefore': "Aucune réponse récente ne mentionne cela.",
  'advisor.k.taught': '{label} : {fact}',
  'advisor.k.told': 'À {name} le {date} : « {text} »',
  'copilotCost.free': 'Réponse tirée de vos données : aucun crédit utilisé. Il reste à Copilot {left} crédits sur {cap} aujourd’hui.',
  'copilotCost.one': 'Cette réponse a utilisé 1 crédit. Il reste à Copilot {left} sur {cap} aujourd’hui.',
  'copilotCost.other': 'Cette réponse a utilisé {n} crédits. Il reste à Copilot {left} sur {cap} aujourd’hui.',
  'inbox.tools.addToReply': 'Ajouter à la réponse',
  'inbox.tools.answerSources': 'D’où cela vient',
};
