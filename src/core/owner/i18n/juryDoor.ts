/**
 * Jury fixes, thread J (2026-12-07; docs/JURY-FIXES.md) — the door, accounts, billing and the public pages. Sign-up
 * asks for the business's name, its kind, its country, an e-mail, a password and two ticks; the kind says what it
 * changes; the age is one tick. The terms gain a section on Books. Every line here is queued for a native read
 * (docs/NATIVE-REVIEW-UI.md).
 */
export const JURY_DOOR_EN = {
  'signup.adult': 'I am 18 or older',
  'signup.problem.adult_missing': 'Tick this to confirm you are 18 or older.',
  'signup.kind.hint': 'Manufacturers, exporters and wholesalers are asked about minimum orders, samples and quantities. Every other kind sells as a shop does. You can change it later.',
  'signup.inviteAsk.link': 'No invitation yet? Ask for one',
  'legal.terms.books.title': 'Books',
  'legal.terms.books.body': 'Where Books is switched on, Nomi prepares invoices, records and reports from what you and your team enter, and may suggest figures such as tax. These are prepared for you to check: Nomi never files anything with a tax office or any authority, and nothing in Nomi is tax, legal or accounting advice. You, or your accountant, check every figure before you rely on it, send it or file it.',
} as const;

export const JURY_DOOR_ZH = {
  'signup.adult': '我已年满 18 岁',
  'signup.problem.adult_missing': '请勾选此项，确认你已年满 18 岁。',
  'signup.kind.hint': '生产商、出口商和批发商会被问到起订量、样品和数量。其他类型都按店铺的方式销售。之后可以修改。',
  'signup.inviteAsk.link': '还没有邀请？在这里申请',
  'legal.terms.books.title': '账簿',
  'legal.terms.books.body': '开启账簿后，Nomi 会根据你和团队录入的内容准备发票、记录和报表，也可能给出税额等数字。这些都只是供你核对的草稿：Nomi 从不向税务机关或任何机构申报，Nomi 中的任何内容都不是税务、法律或会计建议。在使用、发送或申报之前，由你或你的会计核对每一个数字。',
} as const;

export const JURY_DOOR_AR = {
  'signup.adult': 'عمري 18 عامًا أو أكثر',
  'signup.problem.adult_missing': 'ضع علامة هنا لتأكيد أن العمر 18 عامًا أو أكثر.',
  'signup.kind.hint': 'تُسأل جهات التصنيع والمصدّرون وتجار الجملة عن الحد الأدنى للطلب والعينات والكميات. وتبيع الأنواع الأخرى كما يبيع المتجر. ويمكن تغيير ذلك لاحقًا.',
  'signup.inviteAsk.link': 'لا توجد دعوة بعد؟ اطلبها من هنا',
  'legal.terms.books.title': 'الدفاتر',
  'legal.terms.books.body': 'حين تُفعَّل الدفاتر، يُعدّ Nomi الفواتير والسجلات والتقارير مما تُدخله أنت وفريقك، وقد يقترح أرقامًا مثل الضريبة. وكل ذلك مُعدّ لمراجعتك: لا يقدّم Nomi أي إقرار إلى مصلحة الضرائب أو أي جهة، ولا شيء في Nomi يُعدّ استشارة ضريبية أو قانونية أو محاسبية. وتجري مراجعة كل رقم منك أو من محاسبك قبل الاعتماد عليه أو إرساله أو تقديمه.',
} as const;

export const JURY_DOOR_ES = {
  'signup.adult': 'Tengo 18 años o más',
  'signup.problem.adult_missing': 'Marca esta casilla para confirmar que tienes 18 años o más.',
  'signup.kind.hint': 'A fabricantes, exportadores y mayoristas se les pregunta por pedidos mínimos, muestras y cantidades. Los demás tipos venden como una tienda. Puedes cambiarlo después.',
  'signup.inviteAsk.link': '¿Aún no tienes invitación? Pídela aquí',
  'legal.terms.books.title': 'Contabilidad',
  'legal.terms.books.body': 'Cuando la Contabilidad está activada, Nomi prepara facturas, registros e informes con lo que tú y tu equipo introducís, y puede proponer cifras como los impuestos. Todo se prepara para que lo revises: Nomi nunca presenta nada ante Hacienda ni ante ninguna autoridad, y nada en Nomi es asesoramiento fiscal, legal ni contable. Tú, o tu contable, revisáis cada cifra antes de usarla, enviarla o presentarla.',
} as const;

export const JURY_DOOR_FR = {
  'signup.adult': 'Je confirme avoir 18 ans ou plus',
  'signup.problem.adult_missing': 'Cochez cette case pour confirmer que vous avez 18 ans ou plus.',
  'signup.kind.hint': 'Aux fabricants, exportateurs et grossistes, on demande les minimums de commande, les échantillons et les quantités. Les autres types vendent comme une boutique. Vous pourrez le changer plus tard.',
  'signup.inviteAsk.link': 'Pas encore d’invitation ? Demandez-en une ici',
  'legal.terms.books.title': 'Comptes',
  'legal.terms.books.body': 'Lorsque les Comptes sont activés, Nomi prépare des factures, des écritures et des rapports à partir de ce que vous et votre équipe saisissez, et peut proposer des montants comme la taxe. Tout est préparé pour que vous le vérifiiez : Nomi ne dépose jamais rien auprès de l’administration fiscale ni d’aucune autorité, et rien dans Nomi n’est un conseil fiscal, juridique ou comptable. Vous, ou votre comptable, vérifiez chaque montant avant de vous y fier, de l’envoyer ou de le déclarer.',
} as const;
