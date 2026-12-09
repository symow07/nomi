-- =============================================================================
-- 0273 — THE ASSISTANT IS NOMI (rule 154)
--
-- The owner, 2026-12-09: "There is no such a thing called Lily anymore. It's only Nomi. … I don't want any text
-- mentioning something called Lily." New workspaces' main assistant is created as Nomi (src/core/owner/assistants.ts).
-- This renames the main assistant that still carries one of the old default names, Lily or 小雅, to Nomi. A name an
-- owner typed for an assistant of their own is left as it is. Customers never read the name (rule 154).
-- =============================================================================

update assistants set name = 'Nomi'
 where is_default and name in ('Lily', '小雅');

insert into _migrations (version, name) values (273, 'assistant_is_nomi');
