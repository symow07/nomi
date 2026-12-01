/**
 * Jury fixes, thread D (onboarding, going live, teaching, Practice), 2026-12-01: the words its pages add, in all five
 * locales; queued for a native read in docs/NATIVE-REVIEW-UI.md. Nobody is gendered, no "AI", a customer is a customer.
 */
export const JURY_ONBOARDING_EN = {
  'area1.setup.title': 'Getting started',
  'area1.setup.intro': 'Set up your business, then check what is ready for customers.',
  'area1.setup.help': 'Read the steps',
  'goLive.progress': '{done} of {total} done · about {minutes} min of yours left',
  'goLive.progress.done': '{done} of {total} done',
  'goLive.minutes': 'about {n} min',
  'goLive.seeList': 'See what is left before going live',
} as const;

export const JURY_ONBOARDING_ZH: Readonly<Record<keyof typeof JURY_ONBOARDING_EN, string>> = {
  'area1.setup.title': '开始使用',
  'area1.setup.intro': '先把你的生意设置好，再看看哪些已经可以面对客户。',
  'area1.setup.help': '查看步骤',
  'goLive.progress': '{total}项中已完成{done}项 · 你还需要大约{minutes}分钟',
  'goLive.progress.done': '{total}项中已完成{done}项',
  'goLive.minutes': '大约{n}分钟',
  'goLive.seeList': '看看上线前还剩什么',
};

export const JURY_ONBOARDING_AR: Readonly<Record<keyof typeof JURY_ONBOARDING_EN, string>> = {
  'area1.setup.title': 'البدء',
  'area1.setup.intro': 'إعداد النشاط أولًا، ثم معرفة ما أصبح جاهزًا للعملاء.',
  'area1.setup.help': 'قراءة الخطوات',
  'goLive.progress': 'تمّ {done} من {total} · يبقى من وقتك نحو {minutes} دقيقة',
  'goLive.progress.done': 'تمّ {done} من {total}',
  'goLive.minutes': 'نحو {n} دقيقة',
  'goLive.seeList': 'ما تبقّى قبل البدء',
};

export const JURY_ONBOARDING_ES: Readonly<Record<keyof typeof JURY_ONBOARDING_EN, string>> = {
  'area1.setup.title': 'Primeros pasos',
  'area1.setup.intro': 'Configura tu negocio y luego comprueba qué está listo para tus clientes.',
  'area1.setup.help': 'Ver los pasos',
  'goLive.progress': '{done} de {total} hechos · te quedan unos {minutes} min',
  'goLive.progress.done': '{done} de {total} hechos',
  'goLive.minutes': 'unos {n} min',
  'goLive.seeList': 'Ver lo que falta antes de empezar',
};

export const JURY_ONBOARDING_FR: Readonly<Record<keyof typeof JURY_ONBOARDING_EN, string>> = {
  'area1.setup.title': 'Premiers pas',
  'area1.setup.intro': 'Configurez votre activité, puis vérifiez ce qui est prêt pour vos clients.',
  'area1.setup.help': 'Lire les étapes',
  'goLive.progress': '{done} sur {total} faits · encore environ {minutes} min pour vous',
  'goLive.progress.done': '{done} sur {total} faits',
  'goLive.minutes': 'environ {n} min',
  'goLive.seeList': 'Voir ce qui reste avant de commencer',
};
