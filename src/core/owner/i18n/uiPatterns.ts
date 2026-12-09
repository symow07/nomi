/**
 * Jury fixes, A2 — the words of the six approved new patterns (docs/architecture/UI-PATTERNS.md) and of their place on the gallery.
 * The same keys in every language; the zh / ar / es / fr lines are listed for a native read in
 * docs/product/NATIVE-REVIEW-UI.md "UI patterns". Nobody is gendered.
 */
export const UI_PATTERNS_EN = {
  'components.chart': 'A trend',
  'components.viewing': 'Who is looking',
  'components.panel': 'A side panel',
  'components.full': 'A conversation on a phone',
  'components.find': 'Search with results',
  'components.rowStatus': 'Where a row stands',
  'patterns.viewing': '{name} is looking at this',
} as const;

type Keys = Record<keyof typeof UI_PATTERNS_EN, string>;

export const UI_PATTERNS_ZH: Keys = {
  'components.chart': '走势',
  'components.viewing': '谁在查看',
  'components.panel': '侧边面板',
  'components.full': '手机上的对话',
  'components.find': '搜索与结果',
  'components.rowStatus': '每一行的状态',
  'patterns.viewing': '{name} 正在查看',
};

export const UI_PATTERNS_AR: Keys = {
  'components.chart': 'الاتجاه',
  'components.viewing': 'من يطّلع الآن',
  'components.panel': 'لوحة جانبية',
  'components.full': 'محادثة على الهاتف',
  'components.find': 'البحث والنتائج',
  'components.rowStatus': 'حالة كل صف',
  'patterns.viewing': 'يطّلع على هذه الصفحة الآن: {name}',
};

export const UI_PATTERNS_ES: Keys = {
  'components.chart': 'Una tendencia',
  'components.viewing': 'Quién lo está viendo',
  'components.panel': 'Un panel lateral',
  'components.full': 'Una conversación en el móvil',
  'components.find': 'Buscar con resultados',
  'components.rowStatus': 'El estado de una fila',
  'patterns.viewing': '{name} está viendo esto',
};

export const UI_PATTERNS_FR: Keys = {
  'components.chart': 'Une tendance',
  'components.viewing': 'Qui regarde',
  'components.panel': 'Un panneau latéral',
  'components.full': 'Une conversation sur téléphone',
  'components.find': 'Rechercher avec résultats',
  'components.rowStatus': 'L’état d’une ligne',
  'patterns.viewing': '{name} consulte cette page',
};
