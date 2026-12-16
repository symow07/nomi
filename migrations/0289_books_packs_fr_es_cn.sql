-- ---------------------------------------------------------------------------
-- 0289 — COUNTRY PACKS FOR THE BOOKS: FRANCE, SPAIN, CHINA (rule 200; the owner's decision of 2026-12-16 that all
-- three are built, next to Morocco, the United Kingdom and the United States of 0225).
--
--   · Three charts, each the country's own numbering, cut to what a business that sells online uses (about fifty
--     accounts each; the owner adds any other account of the plan by hand):
--       `fr-pcg`        Plan comptable général (règlement ANC n° 2014-03 as amended by n° 2022-06, in force for years
--                        from 2025-01-01): 411 Clients, 401 Fournisseurs, 44571 / 44566 TVA, 512 Banques, 53 Caisse,
--                        707 Ventes de marchandises, 656 / 756 exchange differences on trade debts.
--       `es-pgc-pymes`  Plan General de Contabilidad de Pequeñas y Medianas Empresas (Real Decreto 1515/2007): 430
--                        Clientes, 400 Proveedores, 477 / 472 IVA, 572 Bancos, 570 Caja, 700 Ventas de mercaderías,
--                        668 / 768 diferencias de cambio.
--       `cn-small`      小企业会计准则 (财会〔2011〕17号) chart: 1001 库存现金, 1002 银行存款, 1122 应收账款, 2202 应付账款,
--                        2221 应交税费 with 222101 销项税额, 222102 进项税额, 222103 简易计税 under it, 5001 主营业务收入,
--                        5603 财务费用 (汇兑损益 both ways). Names in Chinese: 会计法 art. 22 keeps records in Chinese.
--   · `businesses.company_number` now also holds France's SIREN (nine digits), Spain's NIF (nine capitals or digits)
--     and China's 统一社会信用代码 (eighteen characters of GB 32100-2015); the app checks each by its own country
--     (src/core/books/countryPacks.ts, registry.ts). `businesses.vat_number` also holds a French (FR, a two-character
--     key, the SIREN) or Spanish (ES and the NIF) VAT number.
--   · `books_retention` gains China: thirty years for vouchers and books (会计档案管理办法, 2015, art. 14). France and
--     Spain are already on record (0218: ten years each).
--
-- Nothing is filed with any authority; no e-invoice, e-report, VERI*FACTU record or fapiao is made (the country page
-- says so). Way back: the templates are unused by an older build; the constraints can be put back as 0225 / 0266 had
-- them once no FR, ES or CN identifier is stored.
-- ---------------------------------------------------------------------------

alter table businesses drop constraint if exists businesses_company_number_shape;
alter table businesses add constraint businesses_company_number_shape
  check (company_number is null or company_number ~ '^([0-9]{8}|[A-Z]{2}[0-9]{6}|[0-9]{9}|[0-9A-Z]{9}|[0-9A-HJ-NPQRTUWXY]{18})$');
alter table businesses drop constraint if exists businesses_vat_number_shape;
alter table businesses add constraint businesses_vat_number_shape
  check (vat_number is null or vat_number ~ '^(GB([0-9]{9}|[0-9]{12}|GD[0-9]{3}|HA[0-9]{3})|FR[0-9A-HJ-NP-Z]{2}[0-9]{9}|ES[0-9A-Z]{9})$');

insert into chart_templates (code, name, country, version, source) values
  ('fr-pcg', 'Plan comptable général (France)', 'FR', '2025',
   'Plan comptable général, règlement ANC n° 2014-03 modifié par le règlement n° 2022-06 (exercices ouverts à compter du 1er janvier 2025); comptes choisis pour un commerce'),
  ('es-pgc-pymes', 'Plan General de Contabilidad de PYMES (España)', 'ES', '2007',
   'Plan General de Contabilidad de Pequeñas y Medianas Empresas, Real Decreto 1515/2007; cuentas elegidas para un comercio'),
  ('cn-small', '小企业会计准则会计科目（中国）', 'CN', '2011',
   '小企业会计准则（财会〔2011〕17号）附录会计科目；应交增值税按销项、进项、简易计税设明细科目')
  on conflict (code) do nothing;

insert into chart_template_accounts (template, code, name, kind, parent_code, holds_money) values
  ('fr-pcg', '101', 'Capital', 'equity', null, false),
  ('fr-pcg', '108', 'Compte de l''exploitant', 'equity', null, false),
  ('fr-pcg', '110', 'Report à nouveau (solde créditeur)', 'equity', null, false),
  ('fr-pcg', '120', 'Résultat de l''exercice (bénéfice)', 'equity', null, false),
  ('fr-pcg', '129', 'Résultat de l''exercice (perte)', 'equity', null, false),
  ('fr-pcg', '164', 'Emprunts auprès des établissements de crédit', 'liability', null, false),
  ('fr-pcg', '2183', 'Matériel de bureau et matériel informatique', 'asset', null, false),
  ('fr-pcg', '2818', 'Amortissements des autres immobilisations corporelles', 'asset', null, false),
  ('fr-pcg', '37', 'Stocks de marchandises', 'asset', null, false),
  ('fr-pcg', '401', 'Fournisseurs', 'liability', null, false),
  ('fr-pcg', '408', 'Fournisseurs - Factures non parvenues', 'liability', null, false),
  ('fr-pcg', '411', 'Clients', 'asset', null, false),
  ('fr-pcg', '419', 'Clients créditeurs', 'liability', null, false),
  ('fr-pcg', '421', 'Personnel - Rémunérations dues', 'liability', null, false),
  ('fr-pcg', '431', 'Sécurité sociale', 'liability', null, false),
  ('fr-pcg', '44551', 'TVA à décaisser', 'liability', null, false),
  ('fr-pcg', '44562', 'TVA sur immobilisations', 'asset', null, false),
  ('fr-pcg', '44566', 'TVA sur autres biens et services', 'asset', null, false),
  ('fr-pcg', '44567', 'Crédit de TVA à reporter', 'asset', null, false),
  ('fr-pcg', '44571', 'TVA collectée', 'liability', null, false),
  ('fr-pcg', '455', 'Associés - Comptes courants', 'liability', null, false),
  ('fr-pcg', '486', 'Charges constatées d''avance', 'asset', null, false),
  ('fr-pcg', '487', 'Produits constatés d''avance', 'liability', null, false),
  ('fr-pcg', '512', 'Banques', 'asset', null, true),
  ('fr-pcg', '53', 'Caisse', 'asset', null, true),
  ('fr-pcg', '58', 'Virements internes', 'asset', null, false),
  ('fr-pcg', '6037', 'Variation des stocks de marchandises', 'expense', null, false),
  ('fr-pcg', '6061', 'Fournitures non stockables (eau, énergie)', 'expense', null, false),
  ('fr-pcg', '607', 'Achats de marchandises', 'expense', null, false),
  ('fr-pcg', '613', 'Locations', 'expense', null, false),
  ('fr-pcg', '616', 'Primes d''assurances', 'expense', null, false),
  ('fr-pcg', '622', 'Rémunérations d''intermédiaires et honoraires', 'expense', null, false),
  ('fr-pcg', '623', 'Publicité, publications, relations publiques', 'expense', null, false),
  ('fr-pcg', '624', 'Transports de biens et transports collectifs du personnel', 'expense', null, false),
  ('fr-pcg', '626', 'Frais postaux et de télécommunications', 'expense', null, false),
  ('fr-pcg', '627', 'Services bancaires et assimilés', 'expense', null, false),
  ('fr-pcg', '641', 'Rémunérations du personnel', 'expense', null, false),
  ('fr-pcg', '645', 'Cotisations de sécurité sociale et de prévoyance', 'expense', null, false),
  ('fr-pcg', '656', 'Pertes de change sur créances et dettes commerciales', 'expense', null, false),
  ('fr-pcg', '666', 'Pertes de change financières', 'expense', null, false),
  ('fr-pcg', '681', 'Dotations aux amortissements, aux dépréciations et aux provisions', 'expense', null, false),
  ('fr-pcg', '706', 'Prestations de services', 'income', null, false),
  ('fr-pcg', '707', 'Ventes de marchandises', 'income', null, false),
  ('fr-pcg', '7085', 'Ports et frais accessoires facturés', 'income', null, false),
  ('fr-pcg', '709', 'Rabais, remises et ristournes accordés', 'income', null, false),
  ('fr-pcg', '756', 'Gains de change sur créances et dettes commerciales', 'income', null, false),
  ('fr-pcg', '758', 'Indemnités et autres produits', 'income', null, false),
  ('fr-pcg', '766', 'Gains de change financiers', 'income', null, false),

  ('es-pgc-pymes', '100', 'Capital social', 'equity', null, false),
  ('es-pgc-pymes', '112', 'Reserva legal', 'equity', null, false),
  ('es-pgc-pymes', '113', 'Reservas voluntarias', 'equity', null, false),
  ('es-pgc-pymes', '129', 'Resultado del ejercicio', 'equity', null, false),
  ('es-pgc-pymes', '170', 'Deudas a largo plazo con entidades de crédito', 'liability', null, false),
  ('es-pgc-pymes', '216', 'Mobiliario', 'asset', null, false),
  ('es-pgc-pymes', '217', 'Equipos para procesos de información', 'asset', null, false),
  ('es-pgc-pymes', '281', 'Amortización acumulada del inmovilizado material', 'asset', null, false),
  ('es-pgc-pymes', '300', 'Mercaderías', 'asset', null, false),
  ('es-pgc-pymes', '400', 'Proveedores', 'liability', null, false),
  ('es-pgc-pymes', '410', 'Acreedores por prestaciones de servicios', 'liability', null, false),
  ('es-pgc-pymes', '430', 'Clientes', 'asset', null, false),
  ('es-pgc-pymes', '438', 'Anticipos de clientes', 'liability', null, false),
  ('es-pgc-pymes', '465', 'Remuneraciones pendientes de pago', 'liability', null, false),
  ('es-pgc-pymes', '472', 'Hacienda Pública, IVA soportado', 'asset', null, false),
  ('es-pgc-pymes', '473', 'Hacienda Pública, retenciones y pagos a cuenta', 'asset', null, false),
  ('es-pgc-pymes', '475', 'Hacienda Pública, acreedora por conceptos fiscales', 'liability', null, false),
  ('es-pgc-pymes', '476', 'Organismos de la Seguridad Social, acreedores', 'liability', null, false),
  ('es-pgc-pymes', '477', 'Hacienda Pública, IVA repercutido', 'liability', null, false),
  ('es-pgc-pymes', '480', 'Gastos anticipados', 'asset', null, false),
  ('es-pgc-pymes', '485', 'Ingresos anticipados', 'liability', null, false),
  ('es-pgc-pymes', '520', 'Deudas a corto plazo con entidades de crédito', 'liability', null, false),
  ('es-pgc-pymes', '551', 'Cuenta corriente con socios y administradores', 'liability', null, false),
  ('es-pgc-pymes', '570', 'Caja, euros', 'asset', null, true),
  ('es-pgc-pymes', '572', 'Bancos e instituciones de crédito c/c vista, euros', 'asset', null, true),
  ('es-pgc-pymes', '600', 'Compras de mercaderías', 'expense', null, false),
  ('es-pgc-pymes', '610', 'Variación de existencias de mercaderías', 'expense', null, false),
  ('es-pgc-pymes', '621', 'Arrendamientos y cánones', 'expense', null, false),
  ('es-pgc-pymes', '623', 'Servicios de profesionales independientes', 'expense', null, false),
  ('es-pgc-pymes', '624', 'Transportes', 'expense', null, false),
  ('es-pgc-pymes', '625', 'Primas de seguros', 'expense', null, false),
  ('es-pgc-pymes', '626', 'Servicios bancarios y similares', 'expense', null, false),
  ('es-pgc-pymes', '627', 'Publicidad, propaganda y relaciones públicas', 'expense', null, false),
  ('es-pgc-pymes', '628', 'Suministros', 'expense', null, false),
  ('es-pgc-pymes', '629', 'Otros servicios', 'expense', null, false),
  ('es-pgc-pymes', '640', 'Sueldos y salarios', 'expense', null, false),
  ('es-pgc-pymes', '642', 'Seguridad Social a cargo de la empresa', 'expense', null, false),
  ('es-pgc-pymes', '668', 'Diferencias negativas de cambio', 'expense', null, false),
  ('es-pgc-pymes', '681', 'Amortización del inmovilizado material', 'expense', null, false),
  ('es-pgc-pymes', '700', 'Ventas de mercaderías', 'income', null, false),
  ('es-pgc-pymes', '705', 'Prestaciones de servicios', 'income', null, false),
  ('es-pgc-pymes', '706', 'Descuentos sobre ventas por pronto pago', 'income', null, false),
  ('es-pgc-pymes', '708', 'Devoluciones de ventas y operaciones similares', 'income', null, false),
  ('es-pgc-pymes', '759', 'Ingresos por servicios diversos', 'income', null, false),
  ('es-pgc-pymes', '768', 'Diferencias positivas de cambio', 'income', null, false),

  ('cn-small', '1001', '库存现金', 'asset', null, true),
  ('cn-small', '1002', '银行存款', 'asset', null, true),
  ('cn-small', '1012', '其他货币资金', 'asset', null, false),
  ('cn-small', '1122', '应收账款', 'asset', null, false),
  ('cn-small', '1123', '预付账款', 'asset', null, false),
  ('cn-small', '1221', '其他应收款', 'asset', null, false),
  ('cn-small', '1403', '原材料', 'asset', null, false),
  ('cn-small', '1405', '库存商品', 'asset', null, false),
  ('cn-small', '1601', '固定资产', 'asset', null, false),
  ('cn-small', '1602', '累计折旧', 'asset', null, false),
  ('cn-small', '2001', '短期借款', 'liability', null, false),
  ('cn-small', '2202', '应付账款', 'liability', null, false),
  ('cn-small', '2203', '预收账款', 'liability', null, false),
  ('cn-small', '2211', '应付职工薪酬', 'liability', null, false),
  ('cn-small', '2221', '应交税费', 'liability', null, false),
  ('cn-small', '222101', '应交增值税（销项税额）', 'liability', '2221', false),
  ('cn-small', '222102', '应交增值税（进项税额）', 'liability', '2221', false),
  ('cn-small', '222103', '应交增值税（简易计税）', 'liability', '2221', false),
  ('cn-small', '222104', '未交增值税', 'liability', '2221', false),
  ('cn-small', '222105', '其他应交税费', 'liability', '2221', false),
  ('cn-small', '2241', '其他应付款', 'liability', null, false),
  ('cn-small', '3001', '实收资本', 'equity', null, false),
  ('cn-small', '3002', '资本公积', 'equity', null, false),
  ('cn-small', '3101', '盈余公积', 'equity', null, false),
  ('cn-small', '3103', '本年利润', 'equity', null, false),
  ('cn-small', '3104', '利润分配', 'equity', null, false),
  ('cn-small', '5001', '主营业务收入', 'income', null, false),
  ('cn-small', '5051', '其他业务收入', 'income', null, false),
  ('cn-small', '5301', '营业外收入', 'income', null, false),
  ('cn-small', '5401', '主营业务成本', 'expense', null, false),
  ('cn-small', '5402', '其他业务成本', 'expense', null, false),
  ('cn-small', '5403', '税金及附加', 'expense', null, false),
  ('cn-small', '5601', '销售费用', 'expense', null, false),
  ('cn-small', '5602', '管理费用', 'expense', null, false),
  ('cn-small', '5603', '财务费用', 'expense', null, false),
  ('cn-small', '5711', '营业外支出', 'expense', null, false),
  ('cn-small', '5801', '所得税费用', 'expense', null, false)
  on conflict (template, code) do nothing;

-- Journals: neither France, Spain nor China prescribes codes; each country's usual ones, the same seven kinds as 0225.
insert into chart_template_journals (template, code, name, kind) values
  ('fr-pcg', 'VT', 'Ventes', 'sales'),
  ('fr-pcg', 'AC', 'Achats', 'purchases'),
  ('fr-pcg', 'BQ', 'Banque', 'bank'),
  ('fr-pcg', 'CA', 'Caisse', 'cash'),
  ('fr-pcg', 'OD', 'Opérations diverses', 'general'),
  ('fr-pcg', 'CL', 'Clôture', 'closing'),
  ('fr-pcg', 'AN', 'À-nouveaux', 'opening'),
  ('es-pgc-pymes', 'VE', 'Ventas', 'sales'),
  ('es-pgc-pymes', 'CO', 'Compras', 'purchases'),
  ('es-pgc-pymes', 'BA', 'Bancos', 'bank'),
  ('es-pgc-pymes', 'CJ', 'Caja', 'cash'),
  ('es-pgc-pymes', 'OD', 'Operaciones diversas', 'general'),
  ('es-pgc-pymes', 'CI', 'Cierre', 'closing'),
  ('es-pgc-pymes', 'AP', 'Apertura', 'opening'),
  ('cn-small', 'XS', '销售', 'sales'),
  ('cn-small', 'CG', '采购', 'purchases'),
  ('cn-small', 'YH', '银行', 'bank'),
  ('cn-small', 'XJ', '现金', 'cash'),
  ('cn-small', 'JZ', '记账', 'general'),
  ('cn-small', 'JS', '结账', 'closing'),
  ('cn-small', 'QC', '期初余额', 'opening')
  on conflict (template, code) do nothing;

insert into books_retention (country, years, law) values
  ('CN', 30, '会计档案管理办法（2015）第十四条：会计凭证、会计账簿保管三十年')
on conflict (country) do nothing;

insert into _migrations (version, name) values (289, 'books_packs_fr_es_cn')
  on conflict (version) do nothing;
