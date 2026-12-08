-- ---------------------------------------------------------------------------
-- 0269 — STARTING BALANCES THAT ARE BALANCES (jury fix I7, thread I bundle 3, rule 144).
--
-- The Books setup step "Starting balances" was marked done once the books had a start day, though nothing on the page
-- asked for a balance (BOOKS-12). Now the page asks: what each bank and cash account held, what customers owed, what
-- was owed to suppliers, and the rest to the owner's own money (an equity account the owner picks, explained). It is
-- written as the opening entry, in the opening journal (0216), on the books' start day, and posted. The step is done
-- when that entry is posted — or when the owner says the business started with nothing, which is recorded here:
--
--   `books_settings.opening_none_at` / `opening_none_by` — the owner's "I started with nothing", once, with who and when.
--
-- Per workspace: each workspace's own row; nothing is set for a workspace that has not said so. Nothing is converted
-- or deleted. Way back: the two columns are read by no older build; setting them back to null returns the step to
-- "to do" (an opening entry, once posted, stays the record, as every posted entry does).
-- ---------------------------------------------------------------------------

alter table books_settings add column if not exists opening_none_at timestamptz;
alter table books_settings add column if not exists opening_none_by text;

insert into _migrations (version, name) values (269, 'books_starting_balances')
  on conflict (version) do nothing;
