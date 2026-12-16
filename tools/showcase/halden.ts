/**
 * Rule 204 — THE HALDEN STUDIO SHOWCASE: an invented London clothing brand using every part of Nomi, for showing
 * the product (the owner, 2026-12-16: "as if they are using Nomi to the max").
 *
 * Built on the public site's demo (tools/site-demo.ts): the same products, photos and customers, sold in pounds,
 * with everything around them filled in: a team of five and their work, the business profile, how the shop sells,
 * what Nomi knows, saved replies, labels, notes, the team's own chat, the channels it is reached on, the website
 * chat, Shopify, ad spend, feedback and Copilot questions.
 *
 * Every name, number and address is invented. Phone numbers are in Ofcom's drama ranges, web and mail addresses on
 * reserved `.example` names, so nothing here can reach a real person. Built LOCALLY (tools/showcase.mjs build), then
 * copied into a showcase workspace, where nothing is sent anywhere.
 */
import { catalogueSql, facesSql } from './halden-catalogue.js';
import { siteDemoSql, siteDemoPhotoSql, SITE_DEMO_BUSINESS_ID } from '../site-demo.js';

const NS = '5d0e0000';
const id = (kind: string, n: number): string => `${NS}-0000-4000-8000-${kind}${String(n).padStart(12 - kind.length, '0')}`;
export const HALDEN_BUSINESS_ID = SITE_DEMO_BUSINESS_ID;
const B = HALDEN_BUSINESS_ID;
export const HALDEN_OWNER = id('f', 1);
const esc = (s: string): string => s.replace(/'/g, "''");
const ago = (min: number): string => `now() - interval '${min} minutes'`;
const days = (d: number): string => `now() - interval '${d} days'`;

/** The site demo, sold in pounds: the shop is in London. */
export function haldenBaseSql(photos: ReadonlyMap<string, Uint8Array>): string {
  return (siteDemoSql() + '\n' + siteDemoPhotoSql(photos))
    .replace(/'USD'/g, "'GBP'")
    .replace(/\$(\d)/g, '£$1')
    + `\nupdate price_tiers set currency = 'GBP' where product_id in (select id from products where business_id = '${B}');`;
}

/** The team of five: Maren owns the shop; the other four have seats but no sign-in. */
export const TEAM = [
  { n: 1, name: 'Maren Halden', title: 'Founder', kind: 'team', languages: 'English, Norwegian', owner: true },
  { n: 2, name: 'Theo Brandt', title: 'Customer care lead', kind: 'lead', languages: 'English, German' },
  { n: 3, name: 'Priya Nair', title: 'Orders and returns', kind: 'team', languages: 'English, Hindi' },
  { n: 4, name: 'Sam Okoro', title: 'Social media', kind: 'team', languages: 'English, Yoruba' },
  { n: 5, name: 'Ines Duarte', title: 'Bookkeeper', kind: 'accountant', languages: 'English, Portuguese' },
] as const;
export const person = (n: number): string => id('f', n);

export function haldenProfileSql(): string {
  return `
update businesses set
  name = 'Halden Studio', country = 'GB', currency = 'GBP', timezone = 'Europe/London', kind = 'brand', product_category = 'apparel',
  description = 'Halden Studio makes calm, well-cut clothes in natural fabrics: linen, merino, organic cotton and silk. Designed in London and made in small runs in Portugal, sold online, at our Hackney studio and on Saturdays at the market.',
  location = 'London, United Kingdom',
  postal_address = 'Unit 4, Lark Yard, 18 Wren Street, London E8 4QT',
  contact_email = 'hello@haldenstudio.example', escalation_email = null, owner_phone = null,
  contact_phone = '+44 20 7946 0321', website = 'https://haldenstudio.example',
  working_hours = 'Monday to Friday 9:00 to 18:00, Saturday 10:00 to 16:00',
  team_size = '2-5', languages_served = '{en,zh,ar,fr,es}', languages_held = '{en,zh,ar,fr,es}', languages_chosen_at = ${days(380)},
  channels_used = '{whatsapp,instagram,messenger,email,web_chat,telegram}',
  created_at = ${days(420)}, signed_up_at = ${days(420)}, owner_adult_at = ${days(420)},
  talks_earned_at = ${days(400)}, sells_earned_at = ${days(390)}, auto_earned_at = ${days(390)}, auto_earned_by = 'Maren Halden',
  autonomy_level_chosen = 'sells', autonomy_level_chosen_at = ${days(390)},
  books_area = true, surveys_on = true, surveys_after_close = true, rotation_on = true, team_sees = 'everyone',
  advisor_history_at = ${days(300)}, advisor_history_by = 'Maren Halden',
  company_number = '09876543', vat_number = 'GB000123456', order_numbering = 'running'
where id = '${B}';
update onboarding_state set assistant_named_at = ${days(418)}, products_imported = 12 where business_id = '${B}';
${TEAM.map((p) => p.n === 1
    ? `update people set name = '${p.name}', title = '${p.title}', languages = '${p.languages}', created_at = ${days(420)}, last_seen_at = ${ago(3)} where id = '${person(1)}';`
    : `insert into people (id, business_id, name, is_owner, kind, title, languages, created_at, last_seen_at, in_rotation, morning_summary, alert_channel) values ('${person(p.n)}', '${B}', '${p.name}', false, '${p.kind}', '${p.title}', '${p.languages}', ${days(400 - p.n * 30)}, ${ago(5 + p.n * 17)}, ${p.kind !== 'accountant'}, false, null) on conflict (id) do nothing;`).join('\n')}
`;
}



const P = (n: number): string => person(n);
const conv = (n: number): string => id('e', n);
const client = (n: number): string => id('c', n);

/**
 * The team's own work over the conversations: Nomi's replies on the record, replies people typed, Nomi's drafts
 * they sent or changed, conversations they marked done, a hand-over and who holds what now. Spread over the four
 * who answer customers by a fixed rule, so a rebuild gives the same picture.
 */
export function haldenWorkSql(): string {
  return `
do $work$
declare
  team text[] := array['${P(1)}', '${P(2)}', '${P(3)}', '${P(4)}'];
  r record; om record; who text; k int := 0;
begin
  -- Nomi's own replies, on the record as the assistant's (rule 0109's auto_sent).
  insert into conversation_events (business_id, conversation_id, type, payload, created_at)
  select o.business_id, o.conversation_id, 'auto_sent',
         jsonb_build_object('capability', 'answer', 'messageId', 'showcase:' || o.id, 'body', o.body), o.sent_at
    from outbound_messages o where o.business_id = '${B}' and o.origin = 'employee';

  for r in select c.id, c.phase, c.updated_at, row_number() over (order by c.created_at, c.id) as n
             from conversations c where c.business_id = '${B}' order by c.created_at, c.id loop
    k := r.n;
    who := team[1 + (k % 4)];
    select * into om from outbound_messages where conversation_id = r.id order by seq desc limit 1;
    if not found then continue; end if;
    if k % 3 = 0 then
      -- A person typed the last reply.
      update outbound_messages set origin = 'owner' where id = om.id;
      delete from conversation_events where conversation_id = r.id and type = 'auto_sent' and payload->>'messageId' = 'showcase:' || om.id;
      insert into conversation_events (business_id, conversation_id, type, payload, created_at)
        values ('${B}', r.id, 'owner_reply', jsonb_build_object('actor', who), om.sent_at);
    elsif k % 3 = 1 then
      -- Nomi drafted it and a person sent it, now and then a little changed.
      delete from conversation_events where conversation_id = r.id and type = 'auto_sent' and payload->>'messageId' = 'showcase:' || om.id;
      insert into drafts (id, business_id, conversation_id, capability, draft_text, status, sent_text, decided_by, decided_at, created_at)
        values (('5d0e0000-0000-4000-8000-a7' || lpad(k::text, 10, '0'))::uuid, '${B}', r.id, 'recommend',
                case when k % 7 = 1 then replace(om.body, '!', '.') || ' Let me know if you have any questions.' else om.body end,
                case when k % 7 = 1 then 'edited' else 'approved' end, om.body, null, om.sent_at, om.sent_at - interval '3 minutes');
      update outbound_messages set approved = true where id = om.id;
      insert into conversation_events (business_id, conversation_id, type, payload, created_at)
        values ('${B}', r.id, 'draft_resolved', jsonb_build_object('draftId', '5d0e0000-0000-4000-8000-a7' || lpad(k::text, 10, '0'),
                'status', case when k % 7 = 1 then 'edited' else 'approved' end, 'actor', who), om.sent_at);
    end if;
    if r.phase = 'closed' then
      update conversations set done_at = r.updated_at + interval '20 minutes', closed_at = r.updated_at + interval '20 minutes' where id = r.id;
      insert into conversation_events (business_id, conversation_id, type, payload, created_at)
        values ('${B}', r.id, 'marked_done', jsonb_build_object('actor', who), r.updated_at + interval '20 minutes');
    end if;
  end loop;

  -- The complaints go to Theo, who leads customer care: Maren handed them over.
  for r in select id, updated_at from conversations where business_id = '${B}' and phase = 'escalated' loop
    update conversations set assigned_to = '${P(2)}', assigned_at = r.updated_at + interval '4 minutes' where id = r.id;
    insert into conversation_events (business_id, conversation_id, type, payload, created_at) values
      ('${B}', r.id, 'takeover', jsonb_build_object('actor', '${P(1)}'), r.updated_at + interval '2 minutes'),
      ('${B}', r.id, 'handed_to', jsonb_build_object('actor', '${P(1)}', 'to', '${P(2)}'), r.updated_at + interval '4 minutes');
  end loop;
  -- Two orders being settled are Priya's; a wholesale-sized ask is Sam's to answer from the shop's Instagram.
  update conversations set assigned_to = '${P(3)}', assigned_at = updated_at where id in ('${conv(4)}', '${conv(11)}');
  update conversations set assigned_to = '${P(4)}', assigned_at = updated_at where id = '${conv(5)}';
  insert into conversation_events (business_id, conversation_id, type, payload, created_at)
  select '${B}', c.id, 'takeover', jsonb_build_object('actor', c.assigned_to), c.updated_at from conversations c
   where c.id in ('${conv(4)}', '${conv(11)}', '${conv(5)}');
end
$work$;
`;
}

/** Notes on conversations, the team's own chat, and the mentions in them. */
export function haldenTeamSql(): string {
  const notes: [number, number, string, number][] = [
    [4, 3, 'Sofia asked for navy in 38. Stock shows two left; I have put one aside until Friday.', 170],
    [7, 2, 'Returns policy confirmed: 30 days, unworn, tags on. She may want to exchange for the S instead.', 250],
    [1, 1, 'Emma has bought from us three times. Happy to do £63 each for two shirts, not lower.', 30],
    [11, 3, 'Paid and packed. Royal Mail Tracked 48, label printed.', 60],
    [8, 4, 'Maya tagged us in a story wearing the cardigan. Asked if we can repost it: yes.', 1400],
    [5, 4, '@Priya can you check the Lagos courier price for the scarf? DHL quoted £14.', 70],
  ];
  const chat: [number, string, number][] = [
    [1, 'Morning all. The autumn restock lands Thursday: 40 trench coats, 60 merino cardigans in all three colours.', 1500],
    [3, 'Thanks Maren. I will update the stock counts as soon as the boxes are in.', 1490],
    [2, 'Nomi handled 31 conversations on its own yesterday. Only the trouser seam complaint needed me.', 900],
    [4, 'The linen shirt reel is at 18k views. Lots of questions about sizes: Nomi is answering with the size guide.', 600],
    [5, 'November is closed in Books. VAT return for the quarter is drafted, I will file it on the 5th.', 400],
    [1, '@Theo please call the customer with the seam problem before 5pm, we will offer a full refund or a new pair.', 140],
    [2, 'Called her. She chose a new pair; Priya is sending it today.', 95],
    [3, 'Sent with Royal Mail Special Delivery. Tracking added to the conversation.', 80],
  ];
  const out: string[] = [];
  notes.forEach(([c, who, text, ago], i) => {
    const nid = id('5a', i + 1);
    const name = TEAM.find((t) => t.n === who)!.name;
    out.push(`insert into conversation_notes (id, business_id, conversation_id, note, created_at, written_by, written_name) values ('${nid}', '${B}', '${conv(c)}', '${esc(text)}', now() - interval '${ago} minutes', '${P(who)}', '${esc(name)}');`);
    if (text.startsWith('@Priya')) {
      out.push(`insert into team_mentions (business_id, person_id, by_person, by_name, conversation_id, note_id, excerpt, created_at) values ('${B}', '${P(3)}', '${P(who)}', '${esc(name)}', '${conv(c)}', '${nid}', '${esc(text)}', now() - interval '${ago} minutes');`);
    }
  });
  chat.forEach(([who, text, ago], i) => {
    const mid = id('5b', i + 1);
    out.push(`insert into team_messages (id, business_id, room, author_id, body, created_at) values ('${mid}', '${B}', 'everyone', '${P(who)}', '${esc(text)}', now() - interval '${ago} minutes');`);
    if (text.startsWith('@Theo')) {
      out.push(`insert into team_mentions (business_id, person_id, by_person, by_name, message_id, excerpt, created_at, seen_at) values ('${B}', '${P(2)}', '${P(who)}', 'Maren Halden', '${mid}', '${esc(text)}', now() - interval '${ago} minutes', now() - interval '${ago - 20} minutes');`);
    }
  });
  // A direct line between Maren and Ines about the books.
  const dm = `dm:${[P(1), P(5)].sort().join(':')}`;
  out.push(
    `insert into team_messages (business_id, room, author_id, body, created_at) values ('${B}', '${dm}', '${P(5)}', 'Two invoices from the Portugal workshop are in Books as bills. Shall I pay them on Friday with the rest?', now() - interval '300 minutes');`,
    `insert into team_messages (business_id, room, author_id, body, created_at) values ('${B}', '${dm}', '${P(1)}', 'Yes please, Friday is perfect. Thank you Ines.', now() - interval '290 minutes');`,
  );
  return out.join('\n');
}

/** Labels on customers, saved replies, segments and the shop's own customer fields. */
export function haldenCustomersSql(): string {
  const labels = ['VIP', 'Wholesale enquiry', 'Repeat buyer', 'Gift order', 'Influencer', 'Market regular'];
  const out: string[] = labels.map((l, i) =>
    `insert into labels (id, business_id, name, created_by, created_at) values ('${id('5c', i + 1)}', '${B}', '${l}', '${P(1)}', ${days(300 - i * 20)});`);
  const tag: [number, number][] = [[1, 1], [1, 3], [8, 3], [8, 5], [4, 3], [10, 4], [5, 2], [2, 1], [13, 6], [100, 3], [104, 1], [112, 4], [118, 6], [125, 5], [130, 3], [140, 1]];
  for (const [c, l] of tag) {
    out.push(`insert into buyer_labels (business_id, client_id, label_id, added_by, added_at) select '${B}', '${client(c)}', '${id('5c', l)}', '${P(1 + (c % 4))}', ${days(5 + (c % 40))} where exists (select 1 from clients where id = '${client(c)}');`);
  }
  const replies: [string, Record<string, string>][] = [
    ['Delivery times', { en: 'UK delivery takes 2 to 3 working days (free over £75). Europe 4 to 6 days, the rest of the world 6 to 9. Express next-day delivery in the UK is £6.', fr: 'Livraison au Royaume-Uni en 2 à 3 jours ouvrés (offerte dès 75 £). Europe 4 à 6 jours, reste du monde 6 à 9.', es: 'Envío al Reino Unido en 2 a 3 días laborables (gratis desde 75 £). Europa 4 a 6 días, resto del mundo 6 a 9.' }],
    ['Returns and exchanges', { en: 'You can return or exchange anything within 30 days, unworn and with the tags on. Exchanges are free; for a refund the return postage is £3.95.', fr: 'Retour ou échange sous 30 jours, non porté et avec les étiquettes. L’échange est gratuit.' }],
    ['Size guide', { en: 'Our sizes run true to size with a relaxed fit. If you are between sizes, go down one for a closer fit. The full size guide is on every product page.' }],
    ['Care for linen', { en: 'Wash at 30°, inside out, on a gentle cycle. Dry naturally and iron while slightly damp. Linen softens with every wash.' }],
    ['Gift wrapping', { en: 'Gift wrapping is free, with a handwritten card. Just tell us what the card should say.', zh: '我们免费提供礼品包装和手写卡片，请告诉我们卡片上要写什么。', ar: 'التغليف كهدية مجاني مع بطاقة مكتوبة بخط اليد. أخبرنا فقط بما تريد كتابته.' }],
    ['Order on its way', { en: 'Good news: your order is on its way. Your tracking link is in the e-mail from Royal Mail; it usually arrives in 2 to 3 working days.' }],
    ['Studio opening hours', { en: 'Our Hackney studio is open Monday to Friday 9:00 to 18:00 and Saturday 10:00 to 16:00. On Saturdays you can also find us at Broadway Market.' }],
  ];
  replies.forEach(([title, texts], i) => out.push(
    `insert into saved_replies (id, business_id, title, texts, created_by, created_at) values ('${id('5d', i + 1)}', '${B}', '${esc(title)}', '${esc(JSON.stringify(texts))}'::jsonb, '${P(1 + (i % 3))}', ${days(200 - i * 15)});`));
  // The customer record's own fields, filled in for the customers the team knows best.
  out.push(`insert into customer_fields (id, business_id, name, position, created_by, created_at) values ('${id('5e', 11)}', '${B}', 'Usual size', 0, '${P(1)}', ${days(250)}), ('${id('5e', 12)}', '${B}', 'Favourite colour', 1, '${P(1)}', ${days(250)}), ('${id('5e', 13)}', '${B}', 'How they found us', 2, '${P(4)}', ${days(200)});`);
  const known: [number, string, string, string][] = [[1, 'M', 'Sand', 'Instagram reel'], [2, 'S', 'Black', 'A friend'], [3, 'M', 'Olive', 'Instagram ad'], [4, '38', 'Navy', 'Google'], [8, 'S', 'Cream', 'Broadway Market'], [9, '32 waist', 'Ink blue', 'Facebook'], [13, 'L', 'White', 'Website chat']];
  for (const [c, size, colour, found] of known) {
    out.push(`insert into customer_field_values (business_id, client_id, field_id, value, updated_at) values ('${B}', '${client(c)}', '${id('5e', 11)}', '${size}', ${days(20)}), ('${B}', '${client(c)}', '${id('5e', 12)}', '${colour}', ${days(20)}), ('${B}', '${client(c)}', '${id('5e', 13)}', '${esc(found)}', ${days(20)});`);
  }
  out.push(
    `insert into custom_field_defs (id, business_id, applies_to, key, label, kind, choices, required) values ('${id('5e', 1)}', '${B}', 'party', 'usual_size', 'Usual size', 'choice', '{XS,S,M,L,XL}', false), ('${id('5e', 2)}', '${B}', 'party', 'birthday', 'Birthday', 'date', null, false);`,
  );
  return out.join('\n');
}

/**
 * The channels and apps, shown connected. Rule 204: every credential here is a stand-in that opens nothing
 * ('v1.showcase…' never decrypts), every account id is invented, and in a showcase nothing is asked of Meta, Google,
 * Shopify or anyone else: what the pages show is what these rows say.
 */
const FAKE = (what: string): string => `v1.showcase.${what}.not-a-credential`;
export function haldenConnectionsSql(): string {
  const PAGE = '104400000000123', IG = '17841400000999123', WABA = '110200000000123', PNID = '1099000000000123', ADS = '1203000000123';
  return `
update channel_credentials set external_ref = '${PNID}', secret_ref = 'whatsapp_accounts:${id('5f', 1)}' where business_id = '${B}' and channel = 'whatsapp';
insert into whatsapp_accounts (id, business_id, waba_id, phone_number_id, display_phone, verified_name, name_status, token_ciphertext, fingerprint, connected_by, connected_at)
  values ('${id('5f', 1)}', '${B}', '${WABA}', '${PNID}', '+44 7700 900123', 'Halden Studio', 'APPROVED', '${FAKE('whatsapp')}', '5d0e5f000001', 'Maren Halden', ${days(410)});
insert into meta_accounts (id, business_id, page_id, page_name, ig_account_id, ig_username, token_ciphertext, fingerprint, scopes, connected_by, connected_at)
  values ('${id('5f', 2)}', '${B}', '${PAGE}', 'Halden Studio', '${IG}', 'haldenstudio', '${FAKE('meta')}', '5d0e5f000002',
          'pages_messaging,instagram_basic,instagram_manage_messages,instagram_manage_comments,pages_show_list', 'Maren Halden', ${days(405)});
insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine) values
  ('${B}', 'messenger', '${PAGE}', 'meta_accounts:${id('5f', 2)}', 'service'),
  ('${B}', 'instagram', '${IG}', 'meta_accounts:${id('5f', 2)}', 'service');
-- The website chat and Telegram, switched on as Settings › Channels does (webChat.ts setChatPage, telegram.ts setTelegram).
insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine) values
  ('${B}', 'web_chat', 'hS7x2QmVb9LkP4wR1tYc8A', 'none', 'service'),
  ('${B}', 'telegram', 'hsT3k9QpW2mZ7vXc', 'installation', 'service');
insert into channels (business_id, kind, status, connected_at) values ('${B}', 'web_chat', 'connected', ${days(380)}), ('${B}', 'telegram', 'connected', ${days(200)})
  on conflict (business_id, kind) do nothing;
update channels c set credential_id = cc.id from channel_credentials cc
 where c.business_id = '${B}' and cc.business_id = c.business_id and cc.channel = c.kind;
insert into mail_accounts (id, business_id, provider, address, refresh_token_ciphertext, fingerprint, scopes, connected_by, connected_at, reads_inbox, inbox_read_at)
  values ('${id('5f', 3)}', '${B}', 'google', 'hello@haldenstudio.example', '${FAKE('mail')}', '5d0e5f000003',
          'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly', 'Maren Halden', ${days(400)}, true, ${ago(4)});
update channels set connected_at = ${days(405)}, last_inbound_at = ${ago(6)}, last_delivered_at = ${ago(5)}, activated_at = ${days(390)}, activated_by = 'Maren Halden', pilot_mode = false
 where business_id = '${B}';
insert into ig_comment_settings (business_id, meta_account_id, account_id, enabled, changed_at, changed_by)
  values ('${B}', '${id('5f', 2)}', '${IG}', true, ${days(200)}, 'Maren Halden');
insert into shopify_connections (id, business_id, shop, way, credential_ciphertext, scopes, api_version_seen, api_version_seen_at, answer_orders, answer_orders_set_by, answer_orders_set_at, connected_by, connected_at, sales_read_at, sales_read_outcome)
  values ('${id('5f', 4)}', '${B}', 'https://halden-studio-showcase.myshopify.com', 'oauth', '${FAKE('shopify')}',
          '{read_products,read_orders,read_customers,read_inventory}', '2026-10', ${ago(30)}, true, 'Maren Halden', ${days(300)}, 'Maren Halden', ${days(380)}, ${ago(12)}, 'ok');
insert into ad_spend_connections (id, business_id, ad_account_id, ad_account_name, account_currency, timezone_name, token_ciphertext, token_fingerprint, state, connected_by, connected_at)
  values ('${id('5f', 5)}', '${B}', '${ADS}', 'Halden Studio ads', 'GBP', 'Europe/London', '${FAKE('ads')}', '5d0e5f000005', 'active', 'Maren Halden', ${days(250)});
insert into ad_spend_days (business_id, ad_account_id, day, platform, amount, currency, timezone_name, estimated, first_read_at, read_at)
select '${B}', '${ADS}', d::date, pl, round(v::numeric, 2)::text, 'GBP', 'Europe/London', true, d + interval '1 day', d + interval '1 day'
  from generate_series((now() at time zone 'Europe/London')::date - 75, (now() at time zone 'Europe/London')::date - 1, interval '1 day') d,
       lateral (values ('instagram', 38 + 9 * sin(extract(doy from d) / 3.0)), ('facebook', 14 + 4 * cos(extract(doy from d) / 4.0))) x(pl, v);
`;
}

/** What Nomi knows and how the shop works: facts per product, house answers, and the procedures people follow. */
export function haldenKnowledgeSql(): string {
  const facts: [number | null, string, string, string][] = [
    [1, 'material', 'Fabric', '100% European linen, stone-washed for softness. Mother-of-pearl buttons.'],
    [1, 'specification', 'Colours and sizes', 'Sand, white, sage and navy. Sizes XS to XL. Relaxed fit.'],
    [2, 'specification', 'Fit and length', 'High waist, wide leg, 78 cm inside leg on every size. Sizes 6 to 18.'],
    [3, 'specification', 'Colours', 'Black, ink blue and terracotta. Sizes XS to XL. Ties at the waist, lined bodice.'],
    [4, 'material', 'Silk', '100% mulberry silk twill, hand-rolled edges, 90 × 90 cm.'],
    [5, 'material', 'Wool', 'Extra-fine 18.5 micron merino from Portugal. Grey, cream and olive.'],
    [5, 'usage', 'Care', 'Hand wash cold or wool cycle, dry flat. Do not tumble dry.'],
    [6, 'material', 'Cotton', 'GOTS-certified organic cotton jersey, 180 g/m². White, black, oat.'],
    [7, 'specification', 'Washes', 'Mid blue and light vintage wash. Rigid denim that softens with wear. Unisex sizes XS to XL.'],
    [8, 'specification', 'Length', 'Mid-calf, 78 cm from the waist. Elastic back waist. Olive and black.'],
    [9, 'material', 'Yarn', 'Soft lambswool and cashmere blend, ribbed knit, one size. Rust, oat and charcoal.'],
    [10, 'specification', 'Size', '42 × 38 cm with a 12 cm base, fits a 15-inch laptop. Inside zip pocket. Natural and black.'],
    [11, 'material', 'Leather', 'Vegetable-tanned Italian leather, solid brass buckle. S, M and L (80, 90 and 100 cm).'],
    [2, 'usage', 'Care', 'Machine wash at 30°, hang to dry, warm iron.'],
    [12, 'material', 'Fabric', 'Water-resistant cotton gabardine, fully lined. Camel and stone. Sizes 6 to 18.'],
    [12, 'restriction', 'Not waterproof', 'Water-resistant, not waterproof: never promise it will keep out heavy rain.'],
    [null, 'faq', 'Where clothes are made', 'Designed in London, cut and sewn in small family workshops near Porto, Portugal.'],
    [null, 'faq', 'Studio visits', 'Customers can try on at the Hackney studio by appointment, Monday to Saturday.'],
    [null, 'faq', 'Gift cards', 'Digital gift cards from £25 to £300, sent by e-mail on the day you choose.'],
    [null, 'buyer_answer', 'Restocks', 'Popular sizes are restocked every six to eight weeks. Customers can ask to be told when a size is back.'],
  ];
  const out: string[] = facts.map(([p, kind, label, content], i) =>
    `insert into product_knowledge (id, business_id, product_id, kind, label, content, source_language, source, status, created_at, updated_at) values ('${id('60', i + 1)}', '${B}', ${p ? `'${id('d', p)}'` : 'null'}, '${kind}', '${esc(label)}', '${esc(content)}', 'en', 'owner_confirmed', 'active', ${days(300 - i * 7)}, ${days(60 - i)});`);
  const procs: [string, { text: string; kind?: string }[]][] = [
    ['A parcel has not arrived', [
      { text: 'Ask for the order number and the e-mail used to order.' },
      { text: 'Look the order up in Shopify and share the tracking link.' },
      { text: 'If it is more than 5 working days late, hand to Priya to open a claim with Royal Mail.', kind: 'handoff' }]],
    ['A customer wants to return or exchange', [
      { text: 'Check the order is within 30 days and the item unworn with tags.' },
      { text: 'Send the returns address: Halden Studio, Unit 4, Lark Yard, London E8 4QT.' },
      { text: 'For an exchange, put the new size aside and tell Priya.', kind: 'handoff' }]],
    ['Something arrived damaged or faulty', [
      { text: 'Say sorry and ask for a photo of the fault.' },
      { text: 'Hand to Theo, who offers a replacement or a full refund the same day.', kind: 'handoff' }]],
    ['A shop or stylist asks for wholesale prices', [
      { text: 'Ask for the shop name, city and the pieces they are interested in.' },
      { text: 'Hand to Maren: wholesale is agreed by her.', kind: 'handoff' }]],
  ];
  // The practice run was done before going live, and the team's own phones were the first Nomi answered.
  out.push(`insert into practice_checks (business_id, item, seen_at) select '${B}', i, ${days(395)} from unnest(array['retail_price','discount_held','bot_answered','person_handoff','handed_over']) i;`);
  out.push(`insert into pilot_allowlist (business_id, phone, label, added_by, added_at) values ('${B}', '447700900456', 'Maren (own phone)', 'Maren Halden', ${days(396)}), ('${B}', '447700900789', 'Theo', 'Maren Halden', ${days(396)});`);
  procs.forEach(([title, steps], i) => out.push(
    `insert into procedures (id, business_id, title, steps, created_by, created_at) values ('${id('61', i + 1)}', '${B}', '${esc(title)}', '${esc(JSON.stringify(steps.map((s) => ({ text: s.text, kind: s.kind ?? 'do' }))))}'::jsonb, 'Maren Halden', ${days(280 - i * 20)});`));
  // Topics that always come to a person: Maren wants these herself.
  ['Wholesale and stockist enquiries', 'Press, collaborations and influencers', 'A complaint about a member of the team'].forEach((title, i) => out.push(
    `insert into procedures (id, business_id, title, steps, created_by, created_at) values ('${id('61', 20 + i)}', '${B}', '${esc(title)}', '[{"text":"Hand it to me","kind":"handoff"}]'::jsonb, 'Maren Halden', ${days(150 - i * 9)});`));
  out.push(
    `insert into follow_up_rules (business_id, enabled, delay_days, wording, enabled_at, updated_at) values ('${B}', true, 2, 'Hi {name}, just checking in: is there anything else I can help you with about the {product}?', ${days(200)}, ${days(200)}) on conflict (business_id) do nothing;`,
  );
  return out.join('\n');
}

/** The website chat (look, visits), Instagram comments, feedback answers and the calendar. */
export function haldenAroundSql(): string {
  const out: string[] = [
    `insert into web_chat_look (business_id, tone, greeting, questions, corner, hello_after, site_url, site_hosts, platform, checked_at, check_found, updated_at, site_looked_at, helpdesk)
       values ('${B}', '#8a5634', 'Hi! Looking for a size, a colour or your order? Ask me anything.', '{"Where is my order?","Which size should I take?","Do you ship to my country?"}', 'right', 20,
               'https://haldenstudio.example', '{haldenstudio.example,www.haldenstudio.example}', 'shopify', ${days(30)}, true, ${days(30)}, ${days(6)}, null);`,
  ];
  // Visitors on the site's pages now and over the last days, for the chat's "on the site" line.
  const pages = ['/products/linen-shirt', '/collections/autumn', '/products/trench-coat', '/pages/size-guide', '/', '/products/merino-cardigan', '/pages/delivery'];
  for (let i = 0; i < 14; i++) {
    const ident = `hs${String(i).padStart(2, '0')}visitor${'x'.repeat(21)}`.slice(0, 32);
    out.push(`insert into web_chat_visits (business_id, channel, identity, page_path, page_at, seen_at) values ('${B}', 'web_chat', '${ident}', '${pages[i % pages.length]}', ${ago(2 + i * 37)}, ${ago(1 + i * 37)}) on conflict do nothing;`);
  }
  const comments: [string, string, number, boolean][] = [
    ['amelia.wears', 'Is this the sand colour? Need it 😍', 1, true],
    ['jojo_in_london', 'Price please?', 6, true],
    ['the.linen.edit', 'Beautiful cut. Do you ship to Canada?', 4, true],
    ['nadia.styles', 'Love the trench!!', 12, false],
    ['ollie.makes', 'Does the cardigan come in olive?', 5, true],
    ['sara_k', 'Restock when?? 🙏', 6, true],
    ['meg.and.mabel', 'Gorgeous', 3, false],
  ];
  comments.forEach(([user, words, product, asking], i) => out.push(
    `insert into ig_comments (business_id, meta_account_id, account_id, comment_id, channel, identity, username, words, media_id, received_at, notified_at, created_at, asking, match_state, product_id, post_url, enriched_at)
       values ('${B}', '${id('5f', 2)}', '17841400000999123', '1790000000000${String(i).padStart(4, '0')}', 'instagram', '17841400001${String(100000 + i)}', '${user}', '${esc(words)}', '1789000000000${product}',
               ${ago(30 + i * 190)}, ${ago(29 + i * 190)}, ${ago(30 + i * 190)}, ${asking}, 'matched', '${id('d', product)}', 'https://www.instagram.com/p/HaldenShowcase${product}/', ${ago(29 + i * 190)});`));
  // Feedback: customers asked after an order or a closed conversation, most of them answered.
  const scores: [number, string | null][] = [[5, 'Fast and friendly, the dress is perfect.'], [5, null], [4, 'Delivery took a day longer than said.'], [5, 'Lovely gift wrapping!'], [5, null], [3, 'Had to ask twice about the size.'], [5, 'Best linen shirt I own.'], [4, null], [5, 'Answered at 11pm, impressive.'], [5, null], [5, 'Exchange was easy.'], [4, null]];
  scores.forEach(([score, text], i) => {
    const c = 100 + i * 3;
    out.push(`insert into survey_asks (business_id, client_id, conversation_id, due_at, state, language, outbound_id, asked_at, score, answer_text, answered_at, created_at, trigger)
      select '${B}', '${client(c)}', cv.id, cv.updated_at + interval '1 day', 'answered', 'en', o.id, cv.updated_at + interval '1 day', ${score}, ${text ? `'${esc(text)}'` : 'null'}, cv.updated_at + interval '1 day 2 hours', cv.updated_at, '${i % 2 ? 'closed' : 'order'}'
        from conversations cv join lateral (select id from outbound_messages where conversation_id = cv.id order by seq desc limit 1) o on true
       where cv.client_id = '${client(c)}' order by cv.created_at limit 1;`);
  });
  // Customers who asked where their order is: Nomi looked it up in Shopify after they gave their order's e-mail.
  ([[104, 'verified', '#HS1057'], [108, 'verified', '#HS1061'], [112, 'mismatch', null], [116, 'verified', '#HS1049'], [121, 'not_found', null], [127, 'verified', '#HS1033']] as const).forEach(([c, outcome, name], i) => out.push(
    `insert into shopify_order_lookups (business_id, conversation_id, asked_at, outcome, order_name, finished_at) select '${B}', id, updated_at - interval '${3 + i} minutes', '${outcome}', ${name ? `'${name}'` : 'null'}, updated_at - interval '${2 + i} minutes' from conversations where client_id = '${client(c)}' order by created_at limit 1;`));
  const cal: [string, number, number, boolean][] = [
    ['Autumn restock arrives', 2, 0, true], ['Broadway Market stall', 3, 10, false], ['Photo shoot: spring linen', 6, 9, false],
    ['VAT return due', 20, 0, true], ['Studio closed: Christmas', 9, 0, true], ['Fitting appointment: wedding party', 1, 14, false],
    ['Pop-up at Coal Drops Yard', 12, 11, false],
  ];
  cal.forEach(([title, d, h, allDay], i) => out.push(
    `insert into calendar_entries (business_id, title, starts_at, ends_at, all_day, created_by, created_at) values ('${B}', '${esc(title)}', date_trunc('day', now()) + interval '${d} days ${h} hours', ${allDay ? 'null' : `date_trunc('day', now()) + interval '${d} days ${h + 2} hours'`}, ${allDay}, '${P(1 + (i % 3))}', ${days(10)});`));
  return out.join('\n');
}

export function showcaseSql(photos: ReadonlyMap<string, Uint8Array>): string {
  return [haldenBaseSql(photos), haldenProfileSql(), haldenWorkSql(), haldenTeamSql(), haldenCustomersSql(),
    haldenConnectionsSql(), haldenKnowledgeSql(), haldenAroundSql(), catalogueSql(photos), facesSql('halden', '5d0e0000', photos)].join('\n');
}
