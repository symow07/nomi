-- =============================================================================
-- 0268 — A PRODUCT AND A TAUGHT FACT ARE FOUND BY WHAT THEY MEAN, NOT ONLY BY THEIR LETTERS
-- (jury fix B2, AGENT-2; the owner's Q-B2, decided 2026-12-08: the model provider already on /privacy, OpenAI).
--
-- Until now a product was found only when the customer's words shared letters with one of its names (0007, 0156), and
-- a taught fact only when they shared letters with its label or its words (0018). "rouge à lèvres" never found
-- "Lipstick"; "do you deliver to Lyon?" never found "Shipping: we send to all of France".
--
-- Each active product and each active taught fact now keeps the MEANING of its words: a list of 512 numbers made by
-- the provider's embedding model (`text-embedding-3-small`, asked for 512 dimensions), with `meaning_of`, the md5 of
-- the model and the words it was made from. A row whose words changed has a `meaning_of` that no longer matches, and
-- is made again by the worker (src/retrieval/meanings.ts), five minutes at most later. A customer's message is given
-- its meaning at the turn, and the two are compared: the closer (dot product of unit vectors = cosine), the nearer.
--
-- WHY real[] AND NOT pgvector. Production has the extension; CI's Postgres, the isolated integration runner's and the
-- owner's Mac do not. A path that only production runs is a path no test runs. A plain array is the same everywhere,
-- and a workspace's catalogue (hundreds of products, a few dozen facts) is compared in milliseconds. 0007's
-- `products.embedding` column (pgvector, never written) is left as it is.
--
-- WHAT A MEANING MAY DO. Found by meaning, a product is a CANDIDATE the analyser may choose (matched_via 'semantic'),
-- after the products found by name; it never makes a "which one?" question (closeCall reads names only) and never
-- lends a taught answer to the fast path (src/pipeline/turn.ts: a FAQ answered alone must be found by its words).
-- =============================================================================

alter table products add column if not exists meaning real[];
alter table products add column if not exists meaning_of text;
alter table product_knowledge add column if not exists meaning real[];
alter table product_knowledge add column if not exists meaning_of text;

-- A meaning written is not a change to the product: its updated_at (read by the WhatsApp catalogue's sync, the lists'
-- order, "changed since") moves only when something else did.
create or replace function products_touch()
returns trigger
language plpgsql set search_path = public as $$
begin
  if (to_jsonb(new) - 'meaning' - 'meaning_of' - 'updated_at') is distinct from (to_jsonb(old) - 'meaning' - 'meaning_of' - 'updated_at') then
    new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists trg_products_updated_at on products;
create trigger trg_products_updated_at before update on products for each row execute function products_touch();

-- B11's ledger split gains its kind: a meaning made is a paid call (rule 29).
alter table usage_calls drop constraint if exists usage_calls_kind_check;
alter table usage_calls add constraint usage_calls_kind_check check (kind in (
  'analyser','writer','copilot','translation','replay','vision','reading','staff_group','transcription','search','other'));

-- The words a product's meaning is made from: every name it is known by, its kind, and what the owner wrote about it.
create or replace function product_meaning_text(p_product_id uuid)
returns text
language sql stable set search_path = public as $$
  select left(concat_ws(E'\n',
           p.name, nullif(p.name_zh, ''),
           (select string_agg(distinct a.alias, ', ') from product_aliases a where a.product_id = p.id and lower(a.alias) <> lower(p.name)),
           nullif(p.category, ''), nullif(p.description, '')), 2000)
    from products p where p.id = p_product_id;
$$;

create or replace function knowledge_meaning_text(p_label text, p_content text)
returns text
language sql immutable parallel safe set search_path = public as $$
  select left(concat_ws(E'\n', p_label, p_content), 2000);
$$;

-- How close two meanings are. Both are unit length (the adapter makes them so): the dot product is the cosine.
-- Two lists of different lengths (a model changed) are not compared: null.
create or replace function meaning_closeness(a real[], b real[])
returns real
language sql immutable parallel safe set search_path = public as $$
  select case when a is null or b is null or cardinality(a) <> cardinality(b) then null
              else (select sum(x * y) from unnest(a, b) as t(x, y))::real end;
$$;

-- ---------------------------------------------------------------------------
-- retrieve_products — names first (0156, unchanged), then products near in meaning that no name found.
-- The third argument was a pgvector literal no caller ever filled; it is the message's meaning now.
-- ---------------------------------------------------------------------------
drop function if exists retrieve_products(uuid, text, text, integer);
-- re-made from 0156: alias_match on the names as before; the semantic branch reads `meaning`, not pgvector.
create or replace function retrieve_products(
  p_business_id uuid,
  p_query       text,
  p_meaning     real[]  default null,  -- the message's meaning; null = names only
  p_k           integer default 20
)
returns table (
  product_id  uuid,
  sku         text,
  name        text,
  category    text,
  moq         integer,
  relevance   real,
  matched_via text
)
language sql stable set search_path = public as $$
  with by_name as (
    select p.id, max(alias_match(pa.alias, p_query))::real as score
      from product_aliases pa
      join products p on p.id = pa.product_id
     where p.business_id = p_business_id
       and p.is_active
       and alias_match(pa.alias, p_query) > 0.15
     group by p.id
  ),
  by_meaning as (
    select p.id, meaning_closeness(p.meaning, p_meaning) as score
      from products p
     where p_meaning is not null
       and p.business_id = p_business_id
       and p.is_active
       and p.meaning is not null
       and p.meaning_of is not distinct from md5('text-embedding-3-small:512:' || product_meaning_text(p.id))
       and meaning_closeness(p.meaning, p_meaning) >= 0.40
     order by score desc
     limit 5
  ),
  fused as (
    select coalesce(n.id, m.id) as id,
           coalesce(n.score, m.score) as score,
           case when n.id is not null and m.id is not null then 'both'
                when n.id is not null then 'trigram'
                else 'semantic' end as via,
           (n.id is not null) as named
      from by_name n full outer join by_meaning m using (id)
  )
  select p.id, p.sku, p.name, p.category, p.moq, f.score, f.via
    from fused f join products p on p.id = f.id
   order by f.named desc, f.score desc
   limit p_k;
$$;

-- ---------------------------------------------------------------------------
-- retrieve_knowledge — the taught facts found by their words (0018, unchanged), then those near in meaning.
-- A fact found by meaning says so (`via` = 'semantic'): it informs the writer; it never answers alone.
-- ---------------------------------------------------------------------------
drop function if exists retrieve_knowledge(uuid, text, uuid, integer);
-- re-made from 0018: the same trigram rows, first, with a `via` column; then the rows near in meaning.
create or replace function retrieve_knowledge(
  p_business_id uuid,
  p_query       text,
  p_product_id  uuid    default null,
  p_k           integer default 6,
  p_meaning     real[]  default null
)
returns table (id uuid, product_id uuid, kind text, label text, content text, source text, relevance real, via text)
language sql stable set search_path = public as $$
  with scoped as (
    select k.* from product_knowledge k
     where k.business_id = p_business_id
       and k.status = 'active'
       and (p_product_id is not null and k.product_id = p_product_id or k.product_id is null)
  ),
  by_words as (
    select k.id, greatest(similarity(lower(k.label), lower(p_query)),
                          similarity(lower(k.content), lower(p_query)))::real as score
      from scoped k
     where greatest(similarity(lower(k.label), lower(p_query)),
                    similarity(lower(k.content), lower(p_query))) > 0.10
  ),
  by_meaning as (
    select k.id, meaning_closeness(k.meaning, p_meaning) as score
      from scoped k
     where p_meaning is not null
       and k.meaning is not null
       and k.meaning_of is not distinct from md5('text-embedding-3-small:512:' || knowledge_meaning_text(k.label, k.content))
       and meaning_closeness(k.meaning, p_meaning) >= 0.40
       and not exists (select 1 from by_words w where w.id = k.id)
     order by score desc
     limit 3
  ),
  found as (
    select w.id, w.score, 'trigram'::text as via, 1 as tier from by_words w
    union all
    select m.id, m.score, 'semantic'::text, 0 from by_meaning m
  )
  select k.id, k.product_id, k.kind, k.label, k.content, k.source, f.score, f.via
    from found f join scoped k on k.id = f.id
   order by f.tier desc, f.score desc,
            case k.source when 'owner_confirmed' then 3 when 'owner_corrected' then 2 else 1 end desc,
            k.created_at desc
   limit p_k;
$$;

-- ---------------------------------------------------------------------------
-- The worker's sweep: which workspaces have a product or a taught fact whose meaning is missing or out of date.
-- Read across workspaces (the definer's right), ids only; each workspace's rows are then read under its own RLS.
-- ---------------------------------------------------------------------------
create or replace function meanings_due_workspaces(p_limit integer default 20)
returns table (business_id uuid)
language sql stable security definer set search_path = public, pg_temp as $$
  select b.id from businesses b
   where exists (select 1 from products p
                  where p.business_id = b.id and p.is_active
                    and p.meaning_of is distinct from md5('text-embedding-3-small:512:' || product_meaning_text(p.id)))
      or exists (select 1 from product_knowledge k
                  where k.business_id = b.id and k.status = 'active'
                    and k.meaning_of is distinct from md5('text-embedding-3-small:512:' || knowledge_meaning_text(k.label, k.content)))
   order by b.id
   limit greatest(1, least(p_limit, 200));
$$;
revoke all on function meanings_due_workspaces(integer) from public;
grant execute on function meanings_due_workspaces(integer) to nomi_app;

insert into _migrations (version, name) values (268, 'meaning_search');
