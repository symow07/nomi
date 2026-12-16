/**
 * PRACTICE, PER WORKSPACE — which of a workspace's tables its practice copy
 * takes (P1, the owner's decision of 2026-09-30; docs/architecture/PRACTICE.md).
 *
 * A practice copy is a second business row, `practice_of` the owner's, that
 * holds what the assistant needs to answer AS THIS BUSINESS — its profile,
 * catalogue, prices, rules, assistant and settings — and nothing about anyone
 * real: no customer, no conversation, no channel, no person. It is refreshed
 * from the live workspace before every practice turn (`practice_refresh`,
 * migration 0086), so a price fixed on Products shows in the next message.
 *
 * Every business-scoped table is named here exactly once, and
 * practice-copy.test.ts holds that against the schema: a table added later
 * that nobody classified fails it, the way `tools/erase-buyer.mjs` refuses what
 * it cannot classify — and every copied table must appear in the refresh.
 * Only the tests read these lists; the refresh itself is SQL (0086).
 */

/**
 * Copied into the practice copy, refreshed every turn.
 *   · products and assistants are UPDATED IN PLACE, matched by `source_id`:
 *     practice's own quotes, orders, conversation state and conversations
 *     reference them with no cascade, so a delete-and-reinsert refresh would
 *     fail as soon as Practice had quoted;
 *   · the rest is replaced whole (nothing practice writes refers to them);
 *   · sample_policy, trade_terms and owner_rates are history tables: only the
 *     current row is copied (per currency pair, for the rate).
 */
export const PRACTICE_COPY = [
  'products', 'product_knowledge',
  'pricing_policy', 'negotiation_rules', 'bundle_rules', 'substitution_rules',
  'claims_policy', 'forbidden_terms', 'factory_closures',
  'sample_policy', 'trade_terms', 'owner_rates',
  'assistants', 'onboarding_state', 'autonomy_policy',
  // 0163 — the languages a capability stands withdrawn from: open ones only, whatever "as if sending alone" says.
  'language_withdrawals',
  // The operator's switches bind Practice as they bind the workspace: a
  // silenced assistant is silenced in Practice too.
  'ops_flags',
  // 0229 — the owner's procedures: the assistant follows them in Practice as it will live.
  'procedures',
] as const;

/** Child tables (no business_id of their own) copied with their parent product. */
export const PRACTICE_COPY_CHILDREN = ['price_tiers', 'product_aliases', 'product_images', 'product_claims'] as const;

/**
 * Never copied. Practice writes its OWN rows into some of these (its
 * conversation, drafts, turns, quotes, orders, the practice customer) — the
 * refresh never touches those. Nothing of the live workspace's is read.
 */
export const PRACTICE_SKIP = [
  'ig_comment_settings', 'ig_comment_login_states', 'ig_comments', 'ig_comment_replies', 'ig_comment_public_replies', 'ig_comment_alerts',
  // What happened: conversations and everything hanging off them.
  'conversations', 'conversation_events', 'conversation_notes', 'conversation_signals', 'handoffs',
  'escalation_events', 'message_fragments', 'drafts', 'turns', 'quotes', 'quote_proofs',
  'orders', 'order_updates', 'order_proposals', 'order_lines', 'payments', 'deliveries', 'repairs',
  'sample_requests', 'promised_dates', 'outbound_messages', 'outbound_transitions', 'spot_checks',
  'capability_events', 'deletion_asks', 'deletion_requests', 'calendar_entries',
  // 0247 — a file or a voice message the owner sent from the reply box: it hangs off a conversation.
  'reply_files',
  // 0272 — what was said again, learned from live conversations: never copied, and Practice keeps its own.
  'answer_bank',
  // 0274 — how often the vault guided this workspace's replies: counts of live work, Practice keeps its own.
  'know_how_uses',
  // 0249 — what the desk's alerts told; 0250 — who opened a conversation: both hang off live work, never Practice's.
  'desk_alert_claims', 'conversation_readers',
  // 0230 — the checks before a change goes live: the workspace's own, never Practice's.
  'case_checks',
  // 0231 — that a month's report went to the owner: the workspace's own, never Practice's.
  'month_report_sends',
  // 0232 — a file of customers kept while the owner checks it: a practice copy keeps none (its trigger refuses).
  'contact_imports',
  // 0261 — the business's own customer fields, their values and its saved lists: a practice copy keeps none.
  'customer_fields', 'customer_field_values', 'customer_segments',
  // Follow-ups are live customer work; neither the rule nor its history is practised.
  'follow_up_rules', 'follow_up_observations', 'follow_up_runs', 'follow_up_approvals',
  // Who: customers, contacts and what was learned about them.
  'clients', 'contacts', 'contact_consent', 'suppressions', 'organization_enrichments',
  // 0155 — a customer's address, now each workspace's own (it carries the business since then).
  'client_channels',
  // 0135 — a real customer's stop: never copied, and a practice customer's stays in its copy.
  'opt_outs',
  // Where: every channel, credential and sending identity — a copy can reach nobody.
  'channels', 'channel_credentials', 'channel_audit', 'channel_events', 'channel_sources',
  'connector_credentials', 'meta_accounts', 'mail_accounts', 'sending_domains',
  // 0215 — her own TikTok account and its grant: a person's, never practised.
  'tiktok_accounts',
  // 0290 — her own TikTok Shop and its grant: never practised.
  'tiktok_shop_accounts',
  // 0237 — her own Shopify store, its credential, and the lookups of real customers' orders: Practice never asks Shopify.
  'shopify_connections', 'shopify_order_lookups', 'shopify_sales_days',
  // Rule 173 (0278) — how the chat looks on the business's own site: the workspace's own setting, never Practice's.
  'web_chat_look',
  // Rules 177, 178 (0282) — the team's own words to each other and who read them: never practised.
  'team_messages', 'team_mentions', 'team_reads',
  // 0283 — live visitors of the live chat page: never copied.
  'web_chat_visits',
  // 0244 — which of the workspace's customers are one person: real customers' links, never practised.
  'person_events', 'person_suggestions', 'person_link_codes',
  // 0238 — her own ad account, its grant and Meta's spend: never practised (a copy is refused one).
  'ad_spend_connections', 'ad_spend_days', 'ad_spend_day_history', 'ad_spend_reads', 'ad_spend_recorded',
  // WA (0120) — her own WhatsApp number and its token: a person's, never practised.
  'whatsapp_accounts', 'whatsapp_templates',
  'pilot_allowlist', 'pilot_log', 'agents',
  // The people who work there, and how they sign in.
  'people', 'logins', 'login_setups',
  // Writing first (the outreach area) is not practised.
  'outreach_settings', 'sequences', 'sequence_steps', 'sequence_enrollments', 'sequence_sends',
  // Money and operations: the copy spends the owner's allowance (P5), not its own.
  'usage_ledger', 'usage_calls', 'tenant_budgets', 'subscriptions', 'app_errors',
  // What the WORKSPACE has seen in Practice (0091): written on the workspace, never on a copy.
  'practice_checks', 'practice_totals',
  // 0224 — a practice photo or voice note: Practice's own, written on the copy, erased with its conversation.
  'practice_media',
  // K1 (0094) — the owner's lists being checked, and their photos: how the
  // catalogue was taught, not what Practice answers from (it copies the products).
  'catalog_imports', 'catalog_import_photos',
  // EXT (0118) — a page of her site, proposed: what she ticked is written to
  // knowledge, which is copied; the proposal itself is how it was taught.
  'knowledge_proposals',
  // HS (0096) — where the owner is in How you sell: what her answers wrote is
  // copied already (claims, knowledge, closures, words, terms, the profile).
  'selling_answers',
  // G5b (0098) — the phones that asked for alerts: a person's, never practised.
  'push_subscriptions',
  // G3 (0101) — the day's allowance alerts sent to the owner: the copy spends hers.
  'allowance_alerts',
  // 0217 — an alert that reached nobody: a copy alerts nobody (P3), so it has none.
  'undelivered_alerts',
  // G7 (0103) — what the operator did to a workspace: never the copy's.
  'workspace_suspensions',
  // KS6 (0115) — the operator's approval of the first connection: a copy never connects.
  'connection_approvals',
  // RET (0116) — the warnings before a never-connected workspace goes: the workspace's, never a copy's.
  'retention_notices',
  // BILL (0117) — what the workspace pays and how many it answered: the copy spends its workspace's.
  'workspace_billing', 'customers_answered', 'stripe_events',
  // Rule 192 — the workspace's own OpenAI or Anthropic key: never copied, the practice copy answers on Nomi's account.
  'model_keys',
  // The warmth run (0123) — customers' photos: the copy has no customers of the workspace's.
  'client_faces',
  // 0126 — the ids-only record of every erasure: the operator's, outliving any workspace; never a copy's.
  'erasure_ledger',
  // 0130 — the advisor's history: each person's own, by their consent; the copy keeps none.
  'advisor_consents', 'advisor_threads', 'advisor_turns', 'advisor_turn_subjects',
  // D4 (0147) — the record of each deletion request chased: the workspace's, never a copy's.
  'deletion_chases',
  // Phase 1 (0148) — how the workspace signed up: a copy never signed up.
  'signup_risk',
  // S1 (0195) — the workspace's saved replies: its people's own words, not copied into Practice.
  'saved_replies',
  // S2 (0196) — the workspace's labels and the labels on its buyers: never copied into Practice.
  'labels', 'buyer_labels',
  // S5 (0199) — the owner's decisions on answers people gave: never copied into Practice.
  'answer_decisions',
  // S6 (0202) — surveys asked of buyers: never copied into Practice.
  'survey_asks',
  // Phase 2a (0150) — the owner's morning summaries: the workspace's, never a copy's.
  'morning_summaries',
  // 0162 — the workspace's count of its own orders: a copy numbers the orders Practice makes in its own count.
  'order_numbers',
  // 0169 (A2.1) — the workspace's books: the record, never copied into Practice, which keeps no books.
  'books_settings', 'accounts', 'journals', 'fiscal_years', 'journal_counters', 'journal_entries', 'journal_lines',
  'tax_codes', 'parties', 'custom_field_defs', 'books_exports', 'documents', 'document_blobs', 'connector_records', 'books_connections', 'tax_start_dates',
  'invoice_counters', 'invoices', 'invoice_lines', 'invoice_payments',
  // 0227 — the spending book: the owner's, never copied into Practice.
  'spending_categories', 'spending_bills', 'recurring_costs', 'spending_proposals', 'statement_imports', 'statement_lines', 'statement_matches',
  'credit_note_counters', 'credit_notes', 'credit_note_lines', 'period_locks', 'document_readings',
  // 0226 — an invoice's public link, each send and each reminder: the workspace's record, never copied into Practice.
  'invoice_links', 'invoice_sends', 'invoice_reminders',
  // Payment bindings and financial records never enter Practice.
  'stripe_connections', 'stripe_mappings', 'stripe_oauth_states', 'stripe_checkout_attempts',
  'stripe_event_inbox', 'stripe_movements', 'stripe_payouts', 'stripe_link_sends',
  // The live catalogue, its publication grants and customer cards never enter Practice.
  'wa_catalogue_items', 'wa_catalogue_batches', 'wa_catalogue_batch_items', 'wa_catalogue_images', 'wa_catalogue_sends',
  // 0255 — the team's own staff groups: theirs, never copied into Practice.
  'team_groups', 'team_group_codes', 'team_group_members', 'team_note_sessions', 'team_note_lines', 'team_group_writes', 'team_group_events',
  // 0264 (J4) — the owner's verdicts on the free first look: theirs, never copied into Practice.
  'first_look_verdicts',
] as const;

export type PracticeTable = (typeof PRACTICE_COPY)[number] | (typeof PRACTICE_SKIP)[number];
