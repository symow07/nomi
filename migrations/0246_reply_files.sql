-- ---------------------------------------------------------------------------
-- 0246 — A FILE OR A VOICE MESSAGE A PERSON SENDS IN A CONVERSATION (the owner, 2026-12-01).
--
-- "I would like to add these to the conversation box … they should be functional so people can add attachment …
-- and also recording a voice message." The person holding a conversation attaches a picture or a PDF, or records
-- their voice, and it goes to the customer on the conversation's own channel.
--
-- A provider fetches what it delivers from an address, and the worker sends only what Nomi itself serves (F1). So
-- the bytes are kept here, like a product's photo (0152): behind an unguessable token, served at `/media/<token>`
-- (a picture) or `/media/<token>/<name>` (a file, a voice message). The bytes say what they are; the name is only
-- what the customer's app shows.
--
-- Each row belongs to ONE conversation and is the customer's data: erased with them (the contract below), never
-- deleted by the app role otherwise (archive-never-erase, 0005).
--
-- A queued message may now be AUDIO (`outbound_messages.kind`; 0024 left it unconstrained on purpose):
-- `media_url` is where it is, the body is empty.
-- ---------------------------------------------------------------------------

create table if not exists reply_files (
  id               uuid primary key default gen_random_uuid(),
  business_id      uuid not null references businesses(id) on delete cascade,
  conversation_id  uuid not null references conversations(id) on delete cascade,
  token            text not null unique check (length(token) >= 32),
  kind             text not null check (kind in ('image', 'document', 'audio')),
  media_type       text not null check (media_type in (
                     'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'audio/ogg', 'audio/mp4')),
  filename         text not null check (filename ~ '^[A-Za-z0-9._-]{1,120}$'),
  bytes            bytea not null check (octet_length(bytes) between 1 and 8388608),
  sent_by          text not null,
  created_at       timestamptz not null default now(),
  check ((kind = 'image') = (media_type like 'image/%')),
  check ((kind = 'document') = (media_type = 'application/pdf')),
  check ((kind = 'audio') = (media_type like 'audio/%'))
);
create index if not exists reply_files_conversation on reply_files (conversation_id, created_at desc);

comment on table reply_files is
  '0246: a picture, a GIF, a PDF or a voice message a person sent in a conversation; the bytes Nomi serves at /media/<token>.';
comment on column outbound_messages.media_url is
  '0024/0226/0246: for kind=''image'', where the picture is (product_images.url or a reply file); for kind=''document'', the file Nomi serves (invoice_links or a reply file); for kind=''audio'', the voice message (a reply file). NULL for text.';

alter table reply_files enable row level security;
drop policy if exists reply_files_tenant on reply_files;
create policy reply_files_tenant on reply_files for all to nomi_app
  using (business_id = current_business_id()) with check (business_id = current_business_id());
drop policy if exists not_for_accountants on reply_files;
create policy not_for_accountants on reply_files as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));
grant select, insert on reply_files to nomi_app;
revoke update, delete, truncate on reply_files from nomi_app;

-- Public: no session. The token to the bytes, their type and their name, and nothing else — not the conversation,
-- not the business. A provider's servers fetch it to deliver what was sent.
create or replace function reply_file(p_token text)
returns table (kind text, media_type text, filename text, bytes bytea)
language sql stable security definer set search_path = public, pg_temp as $$
  select f.kind, f.media_type, f.filename, f.bytes from reply_files f
   where f.token = p_token and p_token is not null and length(p_token) >= 32
   limit 1
$$;
revoke all on function reply_file(text) from public;
grant execute on function reply_file(text) to nomi_app;

-- ── Erasure: rename and wrap, as 0244 does ────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0246()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0246;
  end if;
  if to_regprocedure('customer_erasure_edges_before_0246()') is null then
    alter function customer_erasure_edges() rename to customer_erasure_edges_before_0246;
  end if;
  if to_regprocedure('erase_customer_rows_before_0246(uuid, uuid, uuid, boolean)') is null then
    alter function erase_customer_rows(uuid, uuid, uuid, boolean) rename to erase_customer_rows_before_0246;
  end if;
end $$;

-- What was sent to a customer is theirs, and goes with them.
create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0246()
  union all select 'reply_files', 'erase', null::text[], null::text[], null::text[], null::text
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0246() from public;

create function customer_erasure_edges() returns table (child text, col text, parent text, pcol text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_edges_before_0246()
  union all select 'reply_files', 'conversation_id', 'conversations', 'id'
$$;
revoke all on function customer_erasure_edges() from public;
revoke all on function customer_erasure_edges_before_0246() from public;

-- erase_customer_rows, wrapped: the customer's files go first (their conversations are still there to find them by),
-- counted under 'erased'.
create function erase_customer_rows(p_business uuid, p_client uuid, p_request uuid, p_restored boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  v_counts jsonb;
  v_files bigint;
begin
  delete from reply_files f using conversations c
   where f.business_id = p_business and c.id = f.conversation_id
     and c.business_id = p_business and c.client_id = p_client;
  get diagnostics v_files = row_count;
  v_counts := erase_customer_rows_before_0246(p_business, p_client, p_request, p_restored);
  return jsonb_set(v_counts, '{erased}',
    erasure_add(coalesce(v_counts -> 'erased', '{}'::jsonb), 'reply_files', v_files));
end $$;
revoke all on function erase_customer_rows(uuid, uuid, uuid, boolean) from public;
revoke all on function erase_customer_rows_before_0246(uuid, uuid, uuid, boolean) from public;

insert into _migrations (version, name) values (246, 'reply_files')
  on conflict (version) do nothing;
