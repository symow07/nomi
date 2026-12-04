/**
 * Jury fix S4 (2026-12-04; thread S) — the words the Channels board and Instagram and Messenger's page add: one
 * status word per place ("Connected", "Not connected", "Waiting for Meta", "Coming soon") and the reason in words,
 * and where Nomi stands with Meta when nothing has been submitted yet (STRAT-5). Written in all five languages;
 * queued for a native read in docs/NATIVE-REVIEW-UI.md.
 */
export const SETTINGS_CHANNELS_EN = {
  'chs.waitingMeta': 'Waiting for Meta',
  'chs.why.again': 'Connect it again.',
  'chs.why.testers': 'Test accounts only, until Meta approves.',
  'chs.why.notAsked': 'Test accounts only: Nomi has not asked Meta yet.',
  'chs.meta.notAskedWord': 'Not submitted yet',
  'chs.meta.notAsked': 'Nomi has not yet asked Meta to open Instagram and Messenger to every business. Until Meta approves, only people added for testing can write to you there. Nothing needs redoing when it does.',
  'chs.golive.notAsked': 'asking Meta to open Instagram and Messenger to every business; until Meta approves, only people added for testing get answers there',
} as const;

type Key = keyof typeof SETTINGS_CHANNELS_EN;

export const SETTINGS_CHANNELS_ZH: Record<Key, string> = {
  'chs.waitingMeta': '等 Meta 审批',
  'chs.why.again': '请重新连接。',
  'chs.why.testers': 'Meta 批准前，只限测试账号。',
  'chs.why.notAsked': '只限测试账号：Nomi 还没有向 Meta 申请。',
  'chs.meta.notAskedWord': '还没有提交',
  'chs.meta.notAsked': 'Nomi 还没有向 Meta 申请向所有商家开放 Instagram 和 Messenger。Meta 批准之前，只有加为测试的人能在那里给你发消息。批准后不用重做。',
  'chs.golive.notAsked': '向 Meta 申请向所有商家开放 Instagram 和 Messenger；Meta 批准之前，只有加为测试的人能在那里收到回复',
};

export const SETTINGS_CHANNELS_AR: Record<Key, string> = {
  'chs.waitingMeta': 'بانتظار ميتا',
  'chs.why.again': 'يُرجى الربط من جديد.',
  'chs.why.testers': 'حسابات الاختبار فقط حتى توافق ميتا.',
  'chs.why.notAsked': 'حسابات الاختبار فقط: لم تطلب Nomi من ميتا بعد.',
  'chs.meta.notAskedWord': 'لم يُقدَّم الطلب بعد',
  'chs.meta.notAsked': 'لم تطلب Nomi بعد من ميتا فتح إنستغرام وماسنجر لكل الأنشطة التجارية. وحتى توافق ميتا، لا يكتب إليك هناك إلا من أُضيفوا للاختبار. ولا حاجة إلى إعادة أي شيء بعد الموافقة.',
  'chs.golive.notAsked': 'طلب فتح إنستغرام وماسنجر لكل الأنشطة التجارية من ميتا؛ وحتى توافق ميتا، لا يتلقّى الردود هناك إلا من أُضيفوا للاختبار',
};

export const SETTINGS_CHANNELS_ES: Record<Key, string> = {
  'chs.waitingMeta': 'Esperando a Meta',
  'chs.why.again': 'Vuelve a conectarlo.',
  'chs.why.testers': 'Solo cuentas de prueba, hasta que Meta lo apruebe.',
  'chs.why.notAsked': 'Solo cuentas de prueba: Nomi todavía no lo ha pedido a Meta.',
  'chs.meta.notAskedWord': 'Todavía no enviado',
  'chs.meta.notAsked': 'Nomi todavía no ha pedido a Meta que abra Instagram y Messenger a todos los negocios. Hasta que Meta lo apruebe, solo pueden escribirte allí las personas añadidas para pruebas. No habrá que rehacer nada cuando lo apruebe.',
  'chs.golive.notAsked': 'pedir a Meta que abra Instagram y Messenger a todos los negocios; hasta que Meta lo apruebe, solo reciben respuesta allí las personas añadidas para pruebas',
};

export const SETTINGS_CHANNELS_FR: Record<Key, string> = {
  'chs.waitingMeta': 'En attente de Meta',
  'chs.why.again': 'Connectez-le à nouveau.',
  'chs.why.testers': 'Comptes d’essai seulement, jusqu’à l’accord de Meta.',
  'chs.why.notAsked': 'Comptes d’essai seulement : Nomi ne l’a pas encore demandé à Meta.',
  'chs.meta.notAskedWord': 'Pas encore demandé',
  'chs.meta.notAsked': 'Nomi n’a pas encore demandé à Meta d’ouvrir Instagram et Messenger à toutes les entreprises. Jusqu’à l’accord de Meta, seules les personnes ajoutées pour les essais peuvent vous y écrire. Rien ne sera à refaire ensuite.',
  'chs.golive.notAsked': 'demander à Meta d’ouvrir Instagram et Messenger à toutes les entreprises ; d’ici son accord, seules les personnes ajoutées pour les essais y reçoivent une réponse',
};
