-- =============================================================================
-- 0284 · A HAND-OFF ON THE WEBSITE CHAT ALSO GOES TO THE SHOP'S OUTSIDE HELPDESK (rule 182; the owner, 2026-12-12:
-- hand-offs go to the Inbox AND an outside helpdesk; 2026-12-14: mail leaves from the shop's own mailbox only)
--
--   helpdesk   the address the shop's helpdesk takes new tickets at (Zendesk, Gorgias, Freshdesk, Help Scout or a
--              plain support mailbox all take one). null = none: a hand-off lands in the Inbox alone, as before.
--
-- When the assistant hands a website-chat conversation to a person and the shop's mailbox is connected, the brief and
-- the conversation are mailed to it from that mailbox, with a signed reference in the subject. A reply that comes back
-- to the mailbox carrying a valid reference, from the helpdesk's own domain, is shown to the customer in the chat.
-- Nothing in it is a customer's ('unrelated' in the erasure contract, as the rest of the row). Additive.
-- =============================================================================

alter table web_chat_look add column if not exists helpdesk text
  check (helpdesk is null or (length(helpdesk) <= 254 and helpdesk ~ '^[^@\s<>"]+@[a-z0-9.-]+\.[a-z]{2,}$'));

insert into _migrations (version, name) values (284, 'web_chat_helpdesk')
  on conflict (version) do nothing;
