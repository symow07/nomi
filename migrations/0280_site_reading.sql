-- =============================================================================
-- 0280 · THE BUSINESS'S OWN SITE, READ AND KEPT UP TO DATE (rule 175; website support, block 2; the owner,
-- 2026-12-14: "start block 2")
--
-- Pages of a site could already be read for knowledge (0118, 0220, D11): each reading's lines wait for the owner's
-- ticks. From this release the site set on Settings › Channels › Your website is looked at again every week, and a
-- page that changed is read again, its new lines waiting for the owner's ticks as any reading's do.
--
--   knowledge_proposals.page_print   16 hex of a SHA-256 of the page's text when it was read (the page, not its
--                                    lines): how the weekly look knows the page changed. null = read before 0280;
--                                    the first look writes it down and reads nothing.
--   web_chat_look.site_looked_at     when the site's pages were last looked at; the next look is a week later.
--   channel_audit                    one more action: 'knowledge_clash_settled' (the owner kept one of two lines).
--   site_reading_workspaces()        the daily job's list: a site address set, not looked at in seven days, of a
--                                    real workspace that is switched on and not suspended. Ids only.
--
-- Additive: an older build never reads these. No new table: the erasure contract does not change.
-- =============================================================================

alter table knowledge_proposals
  add column if not exists page_print text check (page_print is null or page_print ~ '^[0-9a-f]{16}$');

alter table web_chat_look
  add column if not exists site_looked_at timestamptz;

create or replace function site_reading_workspaces() returns table (business_id uuid)
language sql stable security definer set search_path = public set row_security = off as $$
  select w.business_id
    from web_chat_look w join businesses b on b.id = w.business_id
   where w.site_url is not null
     and (w.site_looked_at is null or w.site_looked_at < now() - interval '7 days')
     and b.practice_of is null and b.is_active
     and not exists (select 1 from workspace_suspensions s where s.business_id = b.id and s.restored_at is null)
$$;
revoke all on function site_reading_workspaces() from public;
grant execute on function site_reading_workspaces() to nomi_app;

-- The owner's choice between two lines that disagree is on the audit trail, as every knowledge change is.
alter table channel_audit drop constraint if exists channel_audit_action_check;
alter table channel_audit add constraint channel_audit_action_check
  check (action in ('connect','reconnect','disconnect','test','rotate_credential',
                    'set_owner_phone','update_profile','activate','deactivate',
                    'blocked_not_allowlisted','allowlist_add','allowlist_archive',
                    'send_refused','activation_refused','product_edited',
                    'price_rules_set','transcript_corrected',
                    'assistant_added','assistant_changed','assistant_archived',
                    'export_data','deletion_requested','deletion_withdrawn',
                    'assistant_stop','assistant_start',
                    'deletion_dismissed',
                    'product_imported','import_confirmed','prices_to_owner_set','selling_set',
                    'how_you_sell_saved','knowledge_imported','pilot_ended','pilot_resumed',
                    'customer_erased',
                    'opt_out_recorded','opt_out_lifted',
                    'procedure_added','procedure_archived',
                    'customers_imported',
                    -- 0280 — the owner chose between a line read from the site and one taught (rule 175)
                    'knowledge_clash_settled'));

insert into _migrations (version, name) values (280, 'site_reading')
  on conflict (version) do nothing;
