-- =============================================================================
-- 0275 — THE BUSINESS'S LOGO ON ITS INVOICES
--
-- The owner, 2026-12-11: "the customer should be able to upload their logo or stuff like that, so it can be printed on
-- the invoice. It should be a professional invoice, not just a generic text on a paper." The owner uploads one logo on
-- Settings › Books › Invoices; it is drawn at the head of every invoice and credit note, on the page and in the PDF the
-- customer receives.
--
-- Kept in Postgres beside the books' other settings, as a product's photo is (0152): no new keys, no new processor,
-- and the backups already carry it.
--   logo_type   what the bytes are (JPEG or PNG, read from their own first bytes, never the browser's label): the two
--               a PDF can carry, so the page and the PDF show the same picture.
--   logo_bytes  the picture, at most 1 MB.
--   logo_at     when it was last changed: the page's address for it carries this, so a new logo shows at once.
-- Additive: an older build reads books_settings as before and never sees these columns.
-- =============================================================================

alter table books_settings
  add column if not exists logo_type  text check (logo_type is null or logo_type in ('image/jpeg', 'image/png')),
  add column if not exists logo_bytes bytea check (logo_bytes is null or octet_length(logo_bytes) between 1 and 1048576),
  add column if not exists logo_at    timestamptz;

alter table books_settings drop constraint if exists books_settings_logo_whole;
alter table books_settings add constraint books_settings_logo_whole
  check ((logo_type is null) = (logo_bytes is null) and (logo_bytes is null) = (logo_at is null));

insert into _migrations (version, name) values (275, 'invoice_logo')
  on conflict (version) do nothing;
