-- ---------------------------------------------------------------------------
-- 0291 — THE SHOP'S OWN YONYOU AND KINGDEE (rule 202).
--
-- Yonyou (YonSuite) and Kingdee (Cloud Galaxy) join the systems the books are connected to (0179) and read from
-- (0178), as Odoo did: each with a key the shop gives (a self-built app's appKey and appSecret; a third-party login's
-- app id and secret), sealed like every other grant, its connection's row, the records read from it. Neither holds a
-- grant Nomi gives back (the key is the shop's to stop there), so neither is a stale grant (0212). Their taxes are
-- accounts there, not rates, so neither needs start days (0181).
-- ---------------------------------------------------------------------------

alter table connector_credentials drop constraint if exists connector_credentials_connector_check;
alter table connector_credentials add constraint connector_credentials_connector_check
  check (connector in ('apollo', 'sheets', 'odoo', 'xero', 'quickbooks', 'yonyou', 'kingdee'));

alter table books_connections drop constraint if exists books_connections_system_check;
alter table books_connections add constraint books_connections_system_check
  check (system in ('sheets', 'odoo', 'xero', 'quickbooks', 'yonyou', 'kingdee'));

alter table connector_records drop constraint if exists connector_records_system_check;
alter table connector_records add constraint connector_records_system_check
  check (system in ('excel', 'sheets', 'odoo', 'xero', 'quickbooks', 'yonyou', 'kingdee'));

insert into _migrations (version, name) values (291, 'china_ledgers')
  on conflict (version) do nothing;
