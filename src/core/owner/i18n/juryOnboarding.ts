/**
 * Jury fixes, thread D (onboarding, going live, teaching, Practice), 2026-12-01: the words its pages add, in all five
 * locales; queued for a native read in docs/NATIVE-REVIEW-UI.md. Nobody is gendered, no "AI", a customer is a customer.
 */
export const JURY_ONBOARDING_EN = {
  'goLive.progress': '{done} of {total} done · about {minutes} min of yours left',
  'goLive.progress.done': '{done} of {total} done',
  'goLive.minutes': 'about {n} min',
  'goLive.seeList': 'See what is left before going live',
} as const;

export const JURY_ONBOARDING_ZH: Readonly<Record<keyof typeof JURY_ONBOARDING_EN, string>> = {
  'goLive.progress': '{total}项中已完成{done}项 · 你还需要大约{minutes}分钟',
  'goLive.progress.done': '{total}项中已完成{done}项',
  'goLive.minutes': '大约{n}分钟',
  'goLive.seeList': '看看上线前还剩什么',
};

export const JURY_ONBOARDING_AR: Readonly<Record<keyof typeof JURY_ONBOARDING_EN, string>> = {
  'goLive.progress': 'تمّ {done} من {total} · يبقى من وقتك نحو {minutes} دقيقة',
  'goLive.progress.done': 'تمّ {done} من {total}',
  'goLive.minutes': 'نحو {n} دقيقة',
  'goLive.seeList': 'ما تبقّى قبل البدء',
};

export const JURY_ONBOARDING_ES: Readonly<Record<keyof typeof JURY_ONBOARDING_EN, string>> = {
  'goLive.progress': '{done} de {total} hechos · te quedan unos {minutes} min',
  'goLive.progress.done': '{done} de {total} hechos',
  'goLive.minutes': 'unos {n} min',
  'goLive.seeList': 'Ver lo que falta antes de empezar',
};

export const JURY_ONBOARDING_FR: Readonly<Record<keyof typeof JURY_ONBOARDING_EN, string>> = {
  'goLive.progress': '{done} sur {total} faits · encore environ {minutes} min pour vous',
  'goLive.progress.done': '{done} sur {total} faits',
  'goLive.minutes': 'environ {n} min',
  'goLive.seeList': 'Voir ce qui reste avant de commencer',
};
