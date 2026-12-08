-- ---------------------------------------------------------------------------
-- 0266 — TAX THAT IS RIGHT IN EACH COUNTRY (jury fix I1, rule 141; BOOKS-1, -3, -4, -18, -38, STRAT-27).
--
--   · UNITED KINGDOM. The pack had VAT on sales only, so a bill could carry no VAT and every pound of input VAT was
--     lost (BOOKS-1). Three purchase codes join the pack (20 %, 5 % and zero, kind 'deductible', on the same
--     2100 VAT control account as the sales side, as UK books keep one VAT account). Every workspace that already has
--     the UK pack's sales codes gets them here, valid from the same day as its VAT20 code.
--     The seller's VAT registration number (`businesses.vat_number`, "GB" and 9 or 12 digits, or as HMRC writes it
--     for a branch) is kept and printed on its invoices, with the company number (BOOKS-18).
--   · MOROCCO. TVA is due on payment (encaissement, CGI art. 95) unless the business opted for invoicing (débits)
--     (BOOKS-4). `books_settings.tax_basis`: 'cash' or 'invoice'; null means the country's default (Morocco cash,
--     everywhere else invoice). Nothing is converted: no workspace had a choice before, and null keeps the default.
--   · UNITED STATES. A customer who resells (a resale or exemption certificate) is charged no sales tax
--     (`parties.tax_exempt`, false for every existing party) (BOOKS-3, STRAT-27). Rates that change over time and local
--     rates need no column: tax codes are versioned since 0170, and a local rate is one more code.
--
-- Way back: the three columns are unused by an older build and can be dropped; the purchase codes can be closed with a
-- `valid_to` (never deleted while a posted line uses one, 0170).
-- ---------------------------------------------------------------------------

alter table businesses add column if not exists vat_number text;
alter table businesses drop constraint if exists businesses_vat_number_shape;
alter table businesses add constraint businesses_vat_number_shape
  check (vat_number is null or vat_number ~ '^GB([0-9]{9}|[0-9]{12}|GD[0-9]{3}|HA[0-9]{3})$');

alter table books_settings add column if not exists tax_basis text;
alter table books_settings drop constraint if exists books_settings_tax_basis_check;
alter table books_settings add constraint books_settings_tax_basis_check check (tax_basis is null or tax_basis in ('cash', 'invoice'));

alter table parties add column if not exists tax_exempt boolean not null default false;

-- The UK purchase codes, for every workspace already on the UK pack (it has VAT20 on its 2100 account).
insert into tax_codes (business_id, code, label, rate, kind, account_id, valid_from)
select t.business_id, c.code, c.label, c.rate, 'deductible', t.account_id, t.valid_from
  from tax_codes t
  join businesses b on b.id = t.business_id and b.country = 'GB'
  cross join (values ('VAT20_D', 'VAT 20% on purchases', 20::numeric), ('VAT5_D', 'VAT 5% on purchases', 5::numeric),
                     ('VAT0_D', 'VAT zero rate on purchases', 0::numeric)) as c(code, label, rate)
 where t.code = 'VAT20' and t.account_id is not null
   and t.valid_from = (select min(x.valid_from) from tax_codes x where x.business_id = t.business_id and x.code = 'VAT20')
   and not exists (select 1 from tax_codes y where y.business_id = t.business_id and y.code = c.code)
on conflict do nothing;

insert into _migrations (version, name) values (266, 'books_tax_right')
  on conflict (version) do nothing;
