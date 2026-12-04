-- 0254 — a shop's price rule is a percentage, with no floor of its own (jury fix D13, the Prices page).
--
-- A shop or a brand sells at its listed prices. Its one answer is "never discount" or "allow up to N% off", and a
-- floor in money says nothing more: N% off the listed price is already the least it accepts, product by product. So
-- the business-wide row (product_id is null) may carry no floor. Its percentages still bind: the quote engine clamps
-- any discount to `max_discount_pct` and reads a missing floor as nothing below zero (`repos.pricingPolicy`).
--
-- A product's own row always has a floor: it is the figure the owner gave for that product.

alter table pricing_policy alter column floor_price_usd drop not null;

alter table pricing_policy drop constraint if exists pricing_policy_floor_only_shop_default;
alter table pricing_policy add constraint pricing_policy_floor_only_shop_default
  check (floor_price_usd is not null or product_id is null);

-- Found on the way: the "answer for everything" could be written more than once. `unique (business_id, product_id)`
-- treats two NULL product_ids as different, so every save of it after the first added a row instead of changing
-- one, and the quote engine read whichever came first: an owner who changed it kept being held to the old answer.
-- The business keeps the answer it gave last (the newest row by transaction id), and one index allows only one.
delete from pricing_policy pp
 using (
   select id, row_number() over (partition by business_id order by xmin::text::bigint desc, id) as n
     from pricing_policy where product_id is null
 ) older
 where pp.id = older.id and older.n > 1;

create unique index if not exists pricing_policy_one_default on pricing_policy (business_id) where product_id is null;

insert into _migrations (version, name) values (254, 'percent_only_price_rule')
  on conflict (version) do nothing;
