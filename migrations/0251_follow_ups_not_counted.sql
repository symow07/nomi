-- 0251 — a follow-up or an invoice reminder is not a customer answered (the owner, 2026-12-02: "no" to counting
-- them as further customers past the plan's count; amends rule 108).
--
-- A customer counts toward the plan's month when the assistant first answers them: a draft of a reply, or a reply it
-- sent alone (`auto_sent`). Until now every draft counted, so the owner's quote follow-up and an invoice reminder
-- held as a draft (both `capability = 'follow_up'`, written by src/db/followUps.ts and src/outbound/invoiceReminders.ts)
-- could make a quiet customer this month's — and, past the count on a paid plan, a charged one. Nomi wrote to them;
-- they did not write and were not answered. A reply to a customer never carries `follow_up` (capabilityOf in
-- src/core/conversation/autonomy.ts); a reminder sent alone writes no `auto_sent` and never counted.
--
-- Only the trigger's WHEN changes: the function stays 0246's. Rows already counted stay counted (nothing is undone
-- backwards, as 0246 marks nothing backwards).

drop trigger if exists drafts_count_customer on drafts;
create trigger drafts_count_customer after insert on drafts
  for each row when (new.capability is distinct from 'follow_up') execute function count_customer_answered();

insert into _migrations (version, name) values (251, 'follow_ups_not_counted')
  on conflict (version) do nothing;
