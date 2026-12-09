-- =============================================================================
-- 0271 — THE ASSISTANT SAYS WHAT IT IS WHEN ASKED; THE OPENING SENTENCE IS THE OPERATOR'S SWITCH (rule 149)
--
-- The owner, 2026-12-09: "Nomi is gonna impersonate the seller, and it will answer that she is an AI assistant only
-- if it's been asked." Until now the first reply sent alone in a conversation opened with "Hi, I'm <name>,
-- <business>'s AI assistant" (rule 3). From this build it does not, unless the operator sets `disclose_first` for a
-- workspace (or for everyone): a market whose law asks for the sentence up front gets it back without new code.
-- Asked "am I talking to a bot?", the assistant always answers truthfully (rule 4 is unchanged).
--
-- ops_flags learns the flag; nothing else changes. The app only reads it (src/db/opsFlags.ts, `disclosesFirst`).
-- =============================================================================

alter table ops_flags drop constraint if exists ops_flags_flag_check;
alter table ops_flags add constraint ops_flags_flag_check
  check (flag in ('global_silence', 'force_draft', 'silence_capability', 'practice_off', 'connections_off', 'approve_connections', 'retention', 'billing_required', 'disclose_first'));
alter table ops_flags drop constraint if exists ops_flags_check;
alter table ops_flags add constraint ops_flags_check
  check (flag in ('global_silence', 'practice_off', 'connections_off', 'approve_connections', 'retention', 'billing_required', 'disclose_first') or capability is not null);

insert into _migrations (version, name) values (271, 'disclose_first');
