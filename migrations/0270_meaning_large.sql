-- =============================================================================
-- 0270 — THE MEANINGS, MADE BY THE STRONGER MODEL, AND FOUND FROM A FLOOR THE CODE SETS (jury fix B2, rule 143).
--
-- The live check on 2026-12-08 (tools/check-meaning-search.mjs, main 30e9a03) failed 5 of 13 with 0268's
-- `text-embedding-3-small` at 512: a message in another language than the product's came out under 0.40 ("rouge à
-- lèvres" 0.398, "pintalabios" 0.377, «أحمر شفاه» 0.262), and in Chinese the serum came out above the lipstick. Two
-- changes:
--
--   · the model is `text-embedding-3-large` at 1,024 (OpenAI's own figures put it far ahead across languages; the
--     same provider, $0.13 per million tokens). The model and size live in ONE place now, `meaning_key()`: every
--     meaning made by 0268's model no longer matches and is made again by the next sweeps (they are compared only
--     when their key matches, and never when their sizes differ);
--   · the floor is an argument the code passes (`p_floor`, src/llm/embed.ts), so it is set from real numbers without
--     a migration. A meaning offers a CANDIDATE (the analyser chooses, the names come first, it never makes a
--     "which one?") and a fact that informs the writer, never one that answers alone: a lower floor costs a candidate
--     the analyser sets aside, a higher one costs the customer the product they meant.
-- =============================================================================

create or replace function meaning_key()
returns text
language sql immutable parallel safe set search_path = public as $$
  select 'text-embedding-3-large:1024:'::text;
$$;

drop function if exists retrieve_products(uuid, text, real[], integer);
-- re-made from 0268: the key from meaning_key(), the floor from the caller.
create or replace function retrieve_products(
  p_business_id uuid,
  p_query       text,
  p_meaning     real[]  default null,  -- the message's meaning; null = names only
  p_k           integer default 20,
  p_floor       real    default 0.30   -- the closeness a meaning must reach (the code passes its own)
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
       and p.meaning_of is not distinct from md5(meaning_key() || product_meaning_text(p.id))
       and meaning_closeness(p.meaning, p_meaning) >= p_floor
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

drop function if exists retrieve_knowledge(uuid, text, uuid, integer, real[]);
-- re-made from 0268: the key from meaning_key(), the floor from the caller.
create or replace function retrieve_knowledge(
  p_business_id uuid,
  p_query       text,
  p_product_id  uuid    default null,
  p_k           integer default 6,
  p_meaning     real[]  default null,
  p_floor       real    default 0.30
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
       and k.meaning_of is not distinct from md5(meaning_key() || knowledge_meaning_text(k.label, k.content))
       and meaning_closeness(k.meaning, p_meaning) >= p_floor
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

-- re-made from 0268: the key from meaning_key().
create or replace function meanings_due_workspaces(p_limit integer default 20)
returns table (business_id uuid)
language sql stable security definer set search_path = public, pg_temp as $$
  select b.id from businesses b
   where exists (select 1 from products p
                  where p.business_id = b.id and p.is_active
                    and p.meaning_of is distinct from md5(meaning_key() || product_meaning_text(p.id)))
      or exists (select 1 from product_knowledge k
                  where k.business_id = b.id and k.status = 'active'
                    and k.meaning_of is distinct from md5(meaning_key() || knowledge_meaning_text(k.label, k.content)))
   order by b.id
   limit greatest(1, least(p_limit, 200));
$$;
revoke all on function meanings_due_workspaces(integer) from public;
grant execute on function meanings_due_workspaces(integer) to nomi_app;

insert into _migrations (version, name) values (270, 'meaning_large');
