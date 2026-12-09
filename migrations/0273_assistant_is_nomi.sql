-- =============================================================================
-- 0273 — THE ASSISTANT IS NOMI (rule 154)
--
-- The owner, 2026-12-09: "There is no such a thing called Lily anymore. It's only Nomi. … I don't want any text
-- mentioning something called Lily." New workspaces' main assistant is created as Nomi (src/core/owner/assistants.ts).
-- The owner's card, 2026-12-09: "No, it is always Nomi". Every assistant row becomes Nomi: the main one that still
-- carries an old default name (Lily, 小雅), and any name an owner typed. A further assistant is told apart by its job
-- and channels. Customers never read the name (rule 154).
-- =============================================================================

update assistants set name = 'Nomi'
 where name <> 'Nomi';

insert into _migrations (version, name) values (273, 'assistant_is_nomi');
