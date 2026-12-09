/**
 * The customer preview (rule 148; 2026-12-09) — the card a face opens. A business's customer is a customer; nobody is
 * gendered. Translations are Nomi's own, queued for a native read in docs/product/NATIVE-REVIEW-UI.md.
 */
export const CUSTOMER_PREVIEW_EN = {
  'preview.owed': 'Owed',
  'preview.invoices': '{n} invoices',
  'preview.full': 'Full record',
  'preview.copilot': 'Ask Copilot',
  'preview.label': 'Label',
  'preview.addLabel': 'Add a label',
  'preview.noText': 'A photo or file',
} as const;

export const CUSTOMER_PREVIEW_ZH: Record<keyof typeof CUSTOMER_PREVIEW_EN, string> = {
  'preview.owed': '待收',
  'preview.invoices': '{n} 张发票',
  'preview.full': '完整档案',
  'preview.copilot': '问 Copilot',
  'preview.label': '标签',
  'preview.addLabel': '添加标签',
  'preview.noText': '图片或文件',
};

export const CUSTOMER_PREVIEW_AR: Record<keyof typeof CUSTOMER_PREVIEW_EN, string> = {
  'preview.owed': 'المستحق',
  'preview.invoices': 'الفواتير: {n}',
  'preview.full': 'السجل كاملًا',
  'preview.copilot': 'اسأل Copilot',
  'preview.label': 'تصنيف',
  'preview.addLabel': 'إضافة تصنيف',
  'preview.noText': 'صورة أو ملف',
};

export const CUSTOMER_PREVIEW_ES: Record<keyof typeof CUSTOMER_PREVIEW_EN, string> = {
  'preview.owed': 'Pendiente',
  'preview.invoices': '{n} facturas',
  'preview.full': 'Ficha completa',
  'preview.copilot': 'Preguntar a Copilot',
  'preview.label': 'Etiqueta',
  'preview.addLabel': 'Añadir una etiqueta',
  'preview.noText': 'Una foto o un archivo',
};

export const CUSTOMER_PREVIEW_FR: Record<keyof typeof CUSTOMER_PREVIEW_EN, string> = {
  'preview.owed': 'Dû',
  'preview.invoices': '{n} factures',
  'preview.full': 'Fiche complète',
  'preview.copilot': 'Demander à Copilot',
  'preview.label': 'Étiquette',
  'preview.addLabel': 'Ajouter une étiquette',
  'preview.noText': 'Une photo ou un fichier',
};
