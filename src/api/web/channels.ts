import { stateBlock, stateNext } from './stateBlock.js';
import type { MetaReview } from '../../core/channel/metaReview.js';
import { sql } from 'kysely';
import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { maskPhone } from '../../core/channel/phone.js';
import { deriveHealth, type ChannelStatus } from '../../core/channel/health.js';
import {
  CHANNEL_REGISTRY, OUTREACH_CHANNELS, mayInitiate,
  type OutreachChannel, type Requirement,
} from '../../core/channel/registry.js';
import type { TemplateState } from '../../core/channel/window.js';
import { satisfiedRequirements } from '../../core/channel/requirements.js';
import { canBeEnabled, outreachSettings } from '../../db/outreach.js';
import { DAILY_OUTREACH_CEILING } from '../../core/channel/limits.js';
import { sendingDomain, type SendingDomain } from '../../db/sendingDomain.js';
import {
  DNS_RECORDS, mayUseDomain, recordHost, type DnsRecordKind,
} from '../../core/outreach/domain.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, assistantName, outreachShown } from './say.js';

import { validateOwnerPhone } from '../../pipeline/notify.js';
import { META_SHAPE } from '../../core/channel/metaReadiness.js';
import { back, deeper, esc, signalMark } from './layout.js';
import { GO } from './icons.js';
import { sayOnPage } from './shopifyOrders.js';
import { flashBanner, type Flash } from './flash.js';
import { icon } from './icons.js';
import { pageHead, setSection, setRow, saveForm, saveActs, dangerZone, type DangerRow } from './settingsPage.js';
import { connectedChannels } from '../../db/connectedChannels.js';
import { callingCode } from '../../core/channel/callingCodes.js';
import { OWNER_VIEW, type Viewer } from '../../core/conversation/people.js';
import * as show from './values.js';
import { websiteSections, type WebsiteParts } from './websiteChat.js';

/**
 * M9.4 + ADR-0008 — Channel Center. A VIEW + connection-STATE management over
 * the EXISTING channel layer (channels / channel_credentials / channel_audit)
 * reusing M3's deriveHealth. The read model is language-NEUTRAL — a status code,
 * a problem code, a raw timestamp; the renderer localizes. Actions return a
 * result CODE (no strings in the service); the route localizes the flash.
 * NEVER a secret on screen.
 */

const KIND = 'whatsapp';

type ChannelProblem = 'disconnected' | 'needs_relogin' | 'send_failing' | null;

/** deriveHealth's status → the owner-facing problem code (web page only; the
 *  core's Chinese OwnerProblem is left for the notification layer, P3). */
function problemFor(status: ChannelStatus): ChannelProblem {
  if (status === 'disconnected') return 'disconnected';
  if (status === 'needs_attention') return 'needs_relogin';
  if (status === 'degraded') return 'send_failing';
  return null;
}

/** 'not_connected' = never set up (web-only); distinct from owner-disconnected. */
type WebChannelStatus = ChannelStatus | 'not_connected';

export type ChannelView = {
  readonly kind: string;
  readonly connected: boolean;
  readonly status: WebChannelStatus;
  readonly healthOk: boolean;
  /** M34.10 — masked at RENDER by `maskPhone`, not trusted to have been
   *  masked at write. Never a full number, whatever the column holds. */
  readonly displayId: string | null;
  readonly lastActivityAt: Date | null;
  readonly problem: ChannelProblem;
  /**
   * D7 — has the owner STARTED her on this channel? Connected is a wire;
   * started is her decision, and only it means a buyer can be answered.
   */
  readonly activated: boolean;
};

export type ChannelsData = {
  readonly whatsapp: ChannelView;
  readonly ownerPhone: string | null;
  /** M39 — resolved at boot from the provider and the approved-template list. */
  readonly templateState: TemplateState;
  /** M42 — her decision to write first, per channel. Absent means NOT enabled. */
  readonly outreach: ReadonlyMap<OutreachChannel, boolean>;
  /** C4.a — the most first messages a day she has said, per channel. Null or
   *  absent means she has stated none and the default applies. */
  readonly outreachCaps?: ReadonlyMap<OutreachChannel, number | null>;
  /** M40.1 — the domain her mail leaves as, and the last look at its records. */
  readonly domain: SendingDomain | null;
  /**
   * G3 — this installation has a WhatsApp number configured and this factory
   * has never been connected to one, so "Connect this number" can do it here
   * instead of pointing at a guide. Absent reads as false: the guide.
   */
  readonly canConnect?: boolean;
  /**
   * Phase 4b (CC-15) — the country she gave at sign-up, as an ISO code, so a
   * phone field shows an example from her own country. Absent reads as unknown.
   */
  readonly country?: string | null;
  /** A2 — where she said at sign-up that she talks to buyers today, in her order. */
  readonly channelsUsed?: readonly string[];
  /**
   * WA (0120) — Embedded Signup is set up on this installation: a business
   * connects its OWN number, and the installation's number is not offered.
   */
  readonly waSelfServe?: boolean;
  /** WA — the number this business connected itself, when it has one. */
  readonly waOwn?: {
    readonly display: string | null; readonly verifiedName: string | null;
    readonly nameStatus: string | null; readonly needsAttention: boolean;
  } | null;
  /** WA-S — the reopening template's languages on her own number, with Meta's answer for each. */
  readonly waTemplates?: readonly { readonly language: string; readonly status: string; readonly reason: string | null }[];
  /**
   * w4-whole-11 — WhatsApp is connected by the one definition
   * (`connectedChannels`), while this installation has no provider to carry
   * a message: the screen says Connected, and that sending waits on Nomi's
   * team. `whatsapp.connected` stays the provider's answer (Test reads it).
   */
  readonly wiredOnly?: boolean;
};

/** WA-S — a template language as the owner reads it: the language's own name. */
const TEMPLATE_LANGUAGE: Readonly<Record<string, string>> = {
  en: 'English', es: 'Español', pt_BR: 'Português', fr: 'Français', ar: 'العربية', zh_CN: '中文',
};
const TEMPLATE_STATUS = new Set(['APPROVED', 'PENDING', 'REJECTED', 'PAUSED', 'DISABLED']);
const templateStatusKey = (s: string): MessageKey =>
  `channel.wa.template.status.${TEMPLATE_STATUS.has(s) ? s : 'other'}` as MessageKey;

/**
 * WA-S — writing after the customer's 24 hours: what it takes (one message
 * Meta approved), where each language stands, and the two things she can do —
 * ask Meta, or ask Meta again where it stands.
 */
function reopenBlock(locale: Locale, rows: readonly { readonly language: string; readonly status: string; readonly reason: string | null }[], owner: boolean): string {
  const open = rows.some((r) => r.status !== 'APPROVED' && r.status !== 'PENDING') || rows.length === 0;
  return `<div class="ch-reopen">
    <h3 class="sub3">${esc(t(locale, 'channel.wa.template.title'))}</h3>
    <p class="muted ch-desc">${esc(t(locale, 'channel.wa.template.lede'))}</p>
    ${rows.length ? `<ul class="rows">${rows.map((r) => `<li class="row"><bdi>${esc(TEMPLATE_LANGUAGE[r.language] ?? r.language)}</bdi>
      <span class="muted"> · ${esc(t(locale, templateStatusKey(r.status)))}</span></li>`).join('')}</ul>` : ''}
    ${!owner ? '' : `${open ? `<form method="post" action="/app/channels/whatsapp/templates/submit" style="display:inline"><button class="btn" type="submit">${esc(t(locale, 'channel.wa.template.submit'))}</button></form>` : ''}
    ${rows.length ? `<form method="post" action="/app/channels/whatsapp/templates/check" style="display:inline"><button class="btn" type="submit">${esc(t(locale, 'channel.wa.template.check'))}</button></form>` : ''}`}
  </div>`;
}

/** WA — Meta's display-name review, as the owner reads it. */
const NAME_STATUS = new Set(['APPROVED', 'PENDING_REVIEW', 'DECLINED', 'EXPIRED', 'NONE']);
const nameStatusKey = (s: string | null): MessageKey =>
  `channel.wa.nameStatus.${s && NAME_STATUS.has(s) ? s : 'other'}` as MessageKey;

const NO_OUTREACH: ReadonlyMap<OutreachChannel, boolean> = new Map();

export async function loadChannels(
  db: Db, businessIdRaw: string, messagingEnabled: boolean,
  // M39 — resolved at boot, not here: `templateState()` reads the provider and
  // the approved-template list, and asking it twice is how two answers start.
  templateState: TemplateState = 'none',
  /** G3 — the number this installation is configured with, when it has one. */
  connectableNumber: string | null = null,
): Promise<ChannelsData> {
  const bid = parseBusinessId(businessIdRaw);
  const notConnected: ChannelView = {
    kind: KIND, connected: false, status: 'not_connected', healthOk: false, activated: false,
    displayId: null, lastActivityAt: null, problem: null,
  };
  if (!bid.ok) return { whatsapp: notConnected, ownerPhone: null, templateState, outreach: NO_OUTREACH, domain: null, canConnect: false };

  return withTenantTx(db, bid.value, async (tx) => {
    const settings = await outreachSettings(tx, bid.value);
    const outreach = new Map([...settings].map(([k, v]) => [k, v.enabled] as const));
    const outreachCaps = new Map([...settings].map(([k, v]) => [k, v.dailyCap] as const));
    const domain = await sendingDomain(tx, bid.value);
    // G3 — Connect creates the credential; Reconnect reactivates one. Any row
    // at all, active or not, means this factory has been connected before.
    const hasCredential = (await sql<{ n: number }>`
      select count(*)::int as n from channel_credentials
       where business_id = ${bid.value} and channel = ${KIND}
    `.execute(tx)).rows[0]!.n > 0;
    const canConnect = messagingEnabled && connectableNumber !== null && !hasCredential;
    const biz = (await sql<{ p: string | null; country: string | null; channels_used: string[] | null }>`
      select owner_phone as p, country, channels_used from businesses where id = ${bid.value}`.execute(tx)).rows[0];
    const ownerPhone = biz?.p ?? null;
    const about = { country: biz?.country ?? null, channelsUsed: biz?.channels_used ?? [] };
    const row = (await sql<{
      status: string; display_phone: string | null;
      last_inbound_at: Date | null; last_delivered_at: Date | null; last_webhook_at: Date | null;
      consecutive_send_failures: number; last_error: string | null;
      activated: boolean;
    }>`
      select ch.status, ch.display_phone, ch.last_inbound_at, ch.last_delivered_at,
             ch.last_webhook_at, ch.consecutive_send_failures, ch.last_error,
             ch.activated_at is not null as activated
        from channels ch where ch.kind = ${KIND} limit 1
    `.execute(tx)).rows[0];
    // Phase 4b — "connected" is answered once, in `connectedChannels`, for this
    // page and for Setup alike; this page adds only what it alone knows: whether
    // the installation has a provider to carry the message.
    const wired = (await connectedChannels(tx, bid.value)).whatsapp;

    if (!row || !wired || !messagingEnabled) {
      if (row?.status !== 'disconnected') return { whatsapp: notConnected, ownerPhone, templateState, outreach, outreachCaps, domain, canConnect, ...about,
        ...(wired && !messagingEnabled ? { wiredOnly: true } : {}) };
      const health = deriveHealth({
        credentialActive: false, connecting: false, disconnectedByOwner: true,
        lastInboundAt: row.last_inbound_at, lastDeliveredAt: row.last_delivered_at,
        lastWebhookAt: row.last_webhook_at, consecutiveSendFailures: row.consecutive_send_failures,
        lastError: row.last_error,
      }, '');
      return {
        whatsapp: {
          kind: KIND, connected: false, status: health.status, healthOk: false, activated: false,
          displayId: maskPhone(row.display_phone), lastActivityAt: null, problem: problemFor(health.status),
        },
        ownerPhone, templateState, outreach, outreachCaps, domain, canConnect, ...about,
      };
    }

    const health = deriveHealth({
      credentialActive: true, connecting: false, disconnectedByOwner: false,
      lastInboundAt: row.last_inbound_at, lastDeliveredAt: row.last_delivered_at,
      lastWebhookAt: row.last_webhook_at, consecutiveSendFailures: row.consecutive_send_failures,
      lastError: row.last_error,
    }, '');
    const lastAt = row.last_webhook_at ?? row.last_inbound_at ?? row.last_delivered_at;

    return {
      whatsapp: {
        kind: KIND,
        connected: health.status === 'connected' || health.status === 'degraded',
        status: health.status,
        healthOk: health.inboundOk && health.outboundOk,
        displayId: maskPhone(row.display_phone),
        lastActivityAt: lastAt,
        problem: problemFor(health.status),
        activated: row.activated === true,
      },
      ownerPhone, templateState, outreach, outreachCaps, domain, canConnect, ...about,
    };
  });
}

/**
 * Phase 4b (CC-15) — what a phone field shows before anything is typed: her
 * own country's calling code when sign-up told us the country, else a neutral
 * sentence. Never one country's number shown to everybody.
 */
export const phonePlaceholder = (locale: Locale, country: string | null | undefined): string => {
  const cc = callingCode(country);
  return cc ? `+${cc} …` : t(locale, 'settings.alerts.placeholder');
};

/** ── Owner alert-destination setting (minimal action; validated + audited) ── */

export type OwnerPhoneResult = { readonly code: 'saved' | 'cleared' | 'invalid' };

export async function saveOwnerPhone(db: Db, businessIdRaw: string, rawPhone: string, actor: string): Promise<OwnerPhoneResult> {
  const v = validateOwnerPhone(rawPhone);
  if (!v.ok) return { code: 'invalid' };
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { code: 'invalid' };
  await withTenantTx(db, bid.value, async (tx) => {
    await sql`update businesses set owner_phone = ${v.value} where id = ${bid.value}`.execute(tx);
    // Audit: store only a last-4 (not the full number), never a secret.
    const detail = JSON.stringify(v.value ? { last4: v.value.slice(-4) } : { cleared: true });
    await sql`
      insert into channel_audit (business_id, channel_id, action, actor, detail)
      values (${bid.value}, (select id from channels where business_id = ${bid.value} and kind = ${KIND} limit 1),
              'set_owner_phone', ${actor}, ${detail}::jsonb)`.execute(tx);
  });
  return { code: v.value ? 'saved' : 'cleared' };
}

/** ── State actions — real effects on channel_credentials, audited ─────────── */

export type ChannelFlash =
  | 'nothing_to_connect' | 'no_credential'      // M20.4 (F-08)
  | 'disconnected' | 'reconnected' | 'test_ok' | 'test_degraded' | 'test_not_connected' | 'failed'
  // G3 — connecting the configured number.
  | 'connected' | 'already_connected' | 'number_taken' | 'not_configured';
export type ChannelActionResult = { readonly code: ChannelFlash };

async function audit(tx: import('../../db/client.js').Tx, businessId: string, action: string, actor: string) {
  await sql`
    insert into channel_audit (business_id, channel_id, action, actor, detail)
    select ${businessId}, id, ${action}, ${actor}, '{}'::jsonb
      from channels where business_id = ${businessId} and kind = ${KIND}
  `.execute(tx);
}

export async function disconnectChannel(db: Db, businessIdRaw: string, actor: string): Promise<ChannelActionResult> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { code: 'failed' };
  await withTenantTx(db, bid.value, async (tx) => {
    await sql`update channel_credentials set is_active = false where business_id = ${bid.value} and channel = ${KIND}`.execute(tx);
    await sql`update channels set status = 'disconnected', disconnected_at = now(), updated_at = now() where business_id = ${bid.value} and kind = ${KIND}`.execute(tx);
    await audit(tx, bid.value, 'disconnect', actor);
  });
  return { code: 'disconnected' };
}

export async function reconnectChannel(db: Db, businessIdRaw: string, actor: string): Promise<ChannelActionResult> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { code: 'failed' };
  // M20.4 (F-08) — the M21 rehearsal got "已重新连接。小雅又开始接待了。" while the
  // channels table went from 0 rows to 0 rows: the UPDATE matched nothing and the
  // route reported success anyway. Report what the row ACTUALLY says afterwards.
  return withTenantTx(db, bid.value, async (tx) => {
    await sql`update channel_credentials set is_active = true where business_id = ${bid.value} and channel = ${KIND}`.execute(tx);
    await sql`update channels set status = 'connected', connected_at = now(), disconnected_at = null, updated_at = now() where business_id = ${bid.value} and kind = ${KIND}`.execute(tx);
    const row = (await sql<{ status: string; cred: boolean | null }>`
      select ch.status,
             (select bool_or(cc.is_active) from channel_credentials cc
               where cc.business_id = ch.business_id and cc.channel = ${KIND}) as cred
        from channels ch where ch.business_id = ${bid.value} and ch.kind = ${KIND} limit 1
    `.execute(tx)).rows[0];
    if (!row) return { code: 'nothing_to_connect' as const };       // no channel exists
    if (row.cred !== true) return { code: 'no_credential' as const }; // nothing to connect WITH
    await audit(tx, bid.value, 'reconnect', actor);
    return { code: 'reconnected' as const };
  });
}

/**
 * G3 — connect the WhatsApp number this installation is configured with.
 *
 * ── WHY THIS DID NOT EXIST, AND WHAT IT COST ──────────────────────────────
 *
 * An inbound message is matched to a factory by `resolve_tenant`, which reads
 * `channel_credentials`. Nothing in the product ever wrote that table: only the
 * demo seed did. So on the day a real factory went live, every buyer message
 * would have been acknowledged to Meta and dropped (src/main.ts, "unknown
 * credential: ack, never process"), and the Connect button led to a page of
 * steps with no action on it. Activation could not work either: it updates a
 * `channels` row that nothing had created.
 *
 * ── WHAT IT WRITES, AND WHAT IT DOES NOT ─────────────────────────────────
 *
 * The number comes from the HOST's configuration, validated at boot, never
 * from the form — so this route can only ever connect the number the operator
 * set up, and a crafted post cannot claim someone else's. The secret stays in
 * the host environment; `secret_ref` names where it lives rather than holding
 * it (ADR-0005 §4–5: a database backup must never be a credential dump).
 *
 * One tenant transaction: the credential, the channel, the audit row. The
 * credential's key is unique across ALL businesses, and another factory's row
 * is invisible here under RLS — so a number held elsewhere surfaces as
 * `number_taken` from ON CONFLICT, not as an error page.
 *
 * Connecting is not activating. Messages start arriving; she still sends
 * nothing until the owner activates the channel, as before.
 */
export async function connectConfiguredNumber(
  db: Db, businessIdRaw: string, actor: string, phoneNumberId: string | null,
): Promise<ChannelActionResult> {
  if (phoneNumberId === null || !META_SHAPE.phoneNumberId(phoneNumberId)) return { code: 'not_configured' };
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { code: 'failed' };
  return withTenantTx(db, bid.value, async (tx) => {
    const existing = (await sql<{ n: number }>`
      select count(*)::int as n from channel_credentials
       where business_id = ${bid.value} and channel = ${KIND}
    `.execute(tx)).rows[0]!.n;
    // Connected before: that is Reconnect's job, which reactivates what exists.
    if (existing > 0) return { code: 'already_connected' as const };

    const cred = (await sql<{ id: string }>`
      insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine)
      values (${bid.value}, ${KIND}, ${phoneNumberId}, 'env:META_WHATSAPP_ACCESS_TOKEN', 'service')
      on conflict (channel, external_ref) do nothing
      returning id
    `.execute(tx)).rows[0];
    if (!cred) return { code: 'number_taken' as const };

    await sql`
      insert into channels (business_id, kind, status, credential_id, connected_at, disconnected_at, updated_at)
      values (${bid.value}, ${KIND}, 'connected', ${cred.id}::uuid, now(), null, now())
      on conflict (business_id, kind) do update
        set status = 'connected', credential_id = excluded.credential_id,
            connected_at = now(), disconnected_at = null, updated_at = now()
    `.execute(tx);
    await audit(tx, bid.value, 'connect', actor);
    return { code: 'connected' as const };
  });
}

export async function testChannel(db: Db, businessIdRaw: string, actor: string, messagingEnabled: boolean): Promise<ChannelActionResult> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { code: 'failed' };
  const data = await loadChannels(db, businessIdRaw, messagingEnabled);
  await withTenantTx(db, bid.value, (tx) => audit(tx, bid.value, 'test', actor));
  return {
    code: data.whatsapp.connected
      ? (data.whatsapp.healthOk ? 'test_ok' : 'test_degraded')
      : 'test_not_connected',
  };
}

/** Localize an action result for the flash — called by the route (has locale). */
/** A1 — the KEY the notice says, for the page that will write it out. */
export const channelFlash = (code: ChannelFlash): MessageKey =>
  `channel.flash.${code}` as MessageKey;

/** ── Renderers (pure, mobile-first, localized, no secrets) ────────────────── */

function problemBlock(locale: Locale, code: Exclude<ChannelProblem, null>): string {
  const name = assistantName(locale);
  const what = t(locale, `channel.problem.${code}.what` as MessageKey);
  const doing = t(locale, `channel.problem.${code}.doing` as MessageKey, { name });
  const youKey = `channel.problem.${code}.youDo` as MessageKey;
  const hasYou = code !== 'send_failing';
  const youDo = hasYou ? t(locale, youKey) : '';
  // Phase 4 — waiting for the owner (○ amber) where there is something to do; otherwise it did not happen (✕ red).
  return `<div class="prob${hasYou ? '' : ' bad'}">${esc(what)}<br>${esc(doing)}${hasYou ? `<br><b>${esc(youDo)}</b>` : ''}</div>`;
}

/**
 * M39 — the truth about each channel, BEFORE she connects one.
 *
 * Every row is derived by asking `mayInitiate`, never by reading the table
 * beside it. That is what keeps the page and the gate the same answer: when
 * M42 refuses a send it refuses for the reason printed here, because it is the
 * same call.
 */
/**
 * M40.1 — the exact records to add, and what we last saw at each host.
 *
 * The host is DERIVED from her domain and selector by the same `recordHost` the
 * lookup uses, so what she is told to create and what we go looking for cannot
 * be two different names.
 */
export function renderDomain(
  locale: Locale, domain: SendingDomain | null, now: Date = new Date(), viewer: Viewer = OWNER_VIEW,
  /** Rule 104 — on E-mail's own page the two fields are in the page's ONE Save (`domainFields`), not a form here. */
  o: { readonly form?: boolean } = {},
): string {
  // G9a — the domain is hers to set and to check (the routes are owner-only).
  const form = (d: SendingDomain | null) => o.form === false && viewer.isOwner ? '' : viewer.isOwner
    ? domainForm(locale, d) : `<p class="muted">${esc(t(locale, 'staff.ownerDecides'))}</p>`;
  if (!domain) {
    return `<div class="dom">
      <p class="muted">${esc(t(locale, 'domain.none'))}</p>
      ${form(null)}
    </div>`;
  }
  const verdict = mayUseDomain({ check: domain.check, checkedAt: domain.checkedAt }, now);
  const rows = DNS_RECORDS.map((kind: DnsRecordKind) => {
    const state = domain.check?.[kind] ?? null;
    const done = state === 'ok';
    return `<li>
      <span class="pill ${done ? 'ok' : 'warn'}">${esc(t(locale,
        done ? 'reach.req.ready' : 'reach.req.waiting'))}</span>
      <span class="k">${esc(t(locale, `domain.record.${kind}` as MessageKey))}</span>
      <code class="host">${esc(recordHost(kind, domain.domain, domain.dkimSelector))}</code>
      ${state && !done ? `<span class="muted">·&nbsp;${esc(t(locale, `domain.state.${state}` as MessageKey))}</span>` : ''}
    </li>`;
  }).join('');

  const said = verdict.ok
    ? t(locale, 'domain.ready')
    : verdict.error.kind === 'never_checked' ? t(locale, 'domain.neverChecked')
      : verdict.error.kind === 'stale' ? t(locale, 'domain.stale',
        { date: show.when(locale, verdict.error.checkedAt, now) })
        : t(locale, 'domain.incomplete');

  return `<div class="dom">
    <div class="dom-h"><code class="who"><bdi>${esc(domain.domain)}</bdi></code>
      <span class="pill ${verdict.ok ? 'ok' : 'warn'}">${esc(said)}</span></div>
    <p class="muted">${esc(t(locale, 'domain.intro'))}</p>
    <ul class="dns">${rows}</ul>
    ${viewer.isOwner ? `<form method="post" action="/app/channels/domain/check" class="inline">
      <button class="btn" type="submit">${esc(t(locale, 'domain.check'))}</button>
    </form>` : ''}
    ${form(domain)}
  </div>`;
}

function domainForm(locale: Locale, domain: SendingDomain | null): string {
  return `<form method="post" action="/app/channels/domain" class="domform">
    <label class="fld"><span class="muted">${esc(t(locale, 'domain.field.domain'))}</span>
      <input name="domain" required maxlength="253" value="${esc(domain?.domain ?? '')}"
        placeholder="${esc(t(locale, 'domain.field.placeholder'))}" /></label>
    <label class="fld"><span class="muted">${esc(t(locale, 'domain.field.selector'))}</span>
      <input name="selector" maxlength="63" placeholder="nomi" value="${esc(domain?.dkimSelector ?? '')}" />
      <span class="muted small">${esc(t(locale, 'domain.field.selector.hint'))}</span></label>
    <button class="btn" type="submit">${esc(t(locale, 'domain.save'))}</button>
  </form>`;
}

/**
 * C4.a — HER CEILING, on the card that holds the switch.
 *
 * `outreach_settings.daily_cap` is read by the send path the moment e-mail can
 * leave; a column the send path obeys and nothing lets her set would be her
 * rule written by someone else. Empty means "the default", said on the form
 * with the number, so she is never capped by a figure she cannot see.
 *
 * Its own small form, not a field inside the switch's: pressing "stop writing
 * first" must not also submit whatever half-typed number sits beside it.
 *
 * Shown only where a first message can actually go. The first screenshot put a
 * "most a day" box on the WhatsApp card, whose requirements are not met, and a
 * limit on something that cannot happen is a control connected to nothing.
 */
function capForm(locale: Locale, channel: OutreachChannel, cap: number | null, page = false): string {
  // Rule 104 — on a channel's own page the figure is a field of the page's ONE Save.
  if (page) return saveForm('/app/channels/outreach/cap', `<input type="hidden" name="channel" value="${esc(channel)}" />${capRow(locale, cap)}${saveActs(locale)}`);
  return `<form method="post" action="/app/channels/outreach/cap" class="inline capform">
    <input type="hidden" name="channel" value="${esc(channel)}" />
    <label class="fld"><span class="muted">${esc(t(locale, 'outreach.cap.label'))}</span>
      <input name="cap" type="number" inputmode="numeric" min="1" max="10000" step="1"
        value="${cap === null ? '' : String(cap)}" placeholder="${String(DAILY_OUTREACH_CEILING)}" /></label>
    <span class="muted cap-hint">${esc(t(locale, 'outreach.cap.hint', { n: String(DAILY_OUTREACH_CEILING) }))}</span>
    <button class="btn" type="submit">${esc(t(locale, 'outreach.cap.save'))}</button>
  </form>`;
}

/** C4.a — the ceiling as a row of the page's one Save (rule 104): the same field, name and hint. */
export const capRow = (locale: Locale, cap: number | null | string, error?: string): string => setRow(locale, {
  label: t(locale, 'outreach.cap.label'), forId: 'outreach-cap', desc: t(locale, 'outreach.cap.hint', { n: String(DAILY_OUTREACH_CEILING) }),
  control: `<input id="outreach-cap" name="cap" type="number" inputmode="numeric" min="1" max="10000" step="1" value="${cap === null ? '' : esc(String(cap))}" placeholder="${String(DAILY_OUTREACH_CEILING)}"${error ? ' aria-invalid="true"' : ''} />`,
  ...(error ? { error: `<p class="perr" role="alert">${esc(error)}</p>` } : {}),
});

/**
 * Rule 104 — E-mail's two fields (and, where writing first by e-mail can leave, the day's ceiling) as rows of the
 * page's ONE Save. `kept` is what was typed when a save was refused; the refusal is said under its field.
 */
export type EmailKept = { readonly domain?: string; readonly selector?: string; readonly cap?: string; readonly errors?: { readonly domain?: string; readonly cap?: string } };
export function emailSaveForm(locale: Locale, domain: SendingDomain | null, cap: { readonly shown: boolean; readonly value: number | null }, kept: EmailKept = {}): string {
  const bad = kept.errors ?? {};
  const rows = [
    setRow(locale, { label: t(locale, 'domain.field.domain'), forId: 'send-domain',
      control: `<input id="send-domain" name="domain" maxlength="253" dir="ltr" value="${esc(kept.domain ?? domain?.domain ?? '')}" placeholder="${esc(t(locale, 'domain.field.placeholder'))}"${bad.domain ? ' aria-invalid="true"' : ''} />`,
      ...(bad.domain ? { error: `<p class="perr" role="alert">${esc(bad.domain)}</p>` } : {}) }),
    setRow(locale, { label: t(locale, 'domain.field.selector'), forId: 'send-selector', desc: t(locale, 'domain.field.selector.hint'),
      control: `<input id="send-selector" name="selector" maxlength="63" dir="ltr" placeholder="nomi" value="${esc(kept.selector ?? domain?.dkimSelector ?? '')}" />` }),
    ...(cap.shown ? [capRow(locale, kept.cap ?? cap.value, bad.cap)] : []),
  ];
  return saveForm(EMAIL_SAVE, `${setSection({ title: t(locale, 'set.email.domain'), id: 'domain', rows })}${saveActs(locale)}`);
}
/** Where E-mail's one Save posts (the older `/app/channels/domain` and `/app/channels/outreach/cap` still answer). */
export const EMAIL_SAVE = '/app/settings/channels/email';

export function renderReach(
  locale: Locale, satisfied: ReadonlySet<Requirement>,
  enabled: ReadonlyMap<OutreachChannel, boolean> = new Map(),
  domain: SendingDomain | null = null,
  viewer: Viewer = OWNER_VIEW,
  caps: ReadonlyMap<OutreachChannel, number | null> = new Map(),
  /**
   * C9 — the channels a buyer STARTS: whether the host has an account for one,
   * and whether this business has connected it. Only these two states exist
   * here; there is no activation switch, because there is no cold message to
   * hold back on a channel that can only answer.
   */
  inbound: ReadonlyMap<OutreachChannel, InboundLink> = new Map(),
  /** Phase 9 — Instagram's and Messenger's 24 hours are said on their own screen (`metaScreen`), once. */
  windowSaidElsewhere = false,
  /**
   * Phase 9 (w4-business-assistant-05) — the channels a screen of its own
   * shows: each channel's card on the channel's own screen. Absent: all.
   */
  only?: readonly OutreachChannel[],
  /**
   * UI Block 7 (F34) — `true`: drawn as a fold under its name. Rule 104 — `'page'`: a section of the channel's own
   * page, never folded; e-mail's fields and the day's ceiling are then the page's ONE Save, drawn by the page.
   */
  fold: boolean | 'page' = false,
): string {
  const onPage = fold === 'page';
  const shown = only ? OUTREACH_CHANNELS.filter((c) => only.includes(c)) : OUTREACH_CHANNELS;
  const rows = shown.map((channel: OutreachChannel) => {
    const cap = CHANNEL_REGISTRY[channel];
    const decision = mayInitiate(channel, satisfied);
    // Phase 9 — "you can write first once these are in place" waits on nothing
    // the owner has started: the plain pill, like "you cannot write first".
    const tone = decision.ok ? 'ok' : 'stop';
    const headline = decision.ok
      ? t(locale, 'reach.cold.open')
      : decision.error.kind === 'never'
        ? t(locale, 'reach.cold.never')
        : t(locale, 'reach.cold.conditional');

    // What is still outstanding, and what is already done — both, because a
    // list of only the gaps reads as a wall and hides the progress she made.
    // Phase 9 — a requirement not met waits on nothing the owner has started,
    // so its pill is the plain one, not the amber "waits for you"; and each says
    // what it takes and where (V1-437), beside its pill, not wrapped under it.
    // Phase 9 (w4-business-assistant-08) — what only WhatsApp's own settings
    // can show is never marked "Not yet" here: the pill says it is not seen
    // here. (w4-business-assistant-10) — the e-mail records are listed once a
    // domain is saved; before that, the line says to save it first.
    // Jury fix S4 (SELLER-37) — each requirement says "Done", or "Do this" with the step itself beside it, never "Not
    // shown here". "Waiting for Meta" is not said here: no first-message wording's review is recorded (TemplateState
    // has no pending state; the reopen template's status is another template's).
    const reqs = cap.requires.length === 0 ? '' : `<ul class="reqs">${cap.requires.map((r) => {
      const done = satisfied.has(r);
      const how: MessageKey = r === 'verified_sending_domain' && domain === null
        ? 'reach.req.verified_sending_domain.howNone' : `reach.req.${r}.how` as MessageKey;
      return `<li><span class="pill ${done ? 'ok' : 'stop'}">${esc(t(locale, done ? 'reach.req.ready' : 'reach.req.waiting'))}</span><span class="req-t">${
        esc(t(locale, `reach.req.${r}` as MessageKey))}${done ? '' : `<span class="req-how">${esc(t(locale, how))}</span>`}</span></li>`;
    }).join('')}</ul>`;

    const instead = cap.instead.length === 0 ? '' : `
      <div class="instead"><span class="muted">${esc(t(locale, 'reach.instead.title'))}</span>
        <ul>${cap.instead.map((i) =>
          `<li>${esc(t(locale, `reach.instead.${i}` as MessageKey))}</li>`).join('')}</ul></div>`;

    // What the channel allows is not what this product can do yet.
    const notHere = cap.availableHere ? '' :
      `<div class="muted win">${esc(t(locale, 'reach.notHere'))}</div>`;

    /**
     * C9 — connecting the account buyers write to. Shown only where answering
     * is the whole story (`coldInitiate: 'never'`), so it can never be mistaken
     * for a way to start a conversation. Without an account in the host's
     * settings there is no button, for the reason there is no Connect button
     * for a mail app this installation has no client for.
     */
    const connect = cap.coldInitiate !== 'never' ? '' : inboundConnect(locale, channel, inbound.get(channel), viewer);

    const window = cap.replyWindowHours === null || (windowSaidElsewhere && (channel === 'instagram' || channel === 'messenger')) ? '' :
      `<div class="muted win">${esc(t(locale, 'reach.window', { hours: String(cap.replyWindowHours) }))}</div>`;

    /**
     * M42 — her decision, on the card that just told her what the channel
     * allows. Offered ONLY where an uninvited message is possible at all: a
     * switch that changes nothing is worse than no switch, and Instagram is
     * exactly where an owner would expect one to work.
     *
     * The warning is not fine print and is not conditional on her clicking
     * anything. She is about to accept that a first message to someone who
     * never asked can cost her the number permanently, and that sentence
     * belongs on the screen where the decision is made.
     */
    const on = enabled.get(channel) === true;
    // G9a — the switch is the owner's; a sales assistant sees the state, not the switch.
    // D — and there is no switch at all where the outreach area is off: a
    // control for an area that does not exist here is a link to it.
    const toggle = !canBeEnabled(channel) || !outreachShown() ? '' : !viewer.isOwner
      ? `<div class="outreach"><span class="${on ? 'on' : 'muted'}">${esc(t(locale, on ? 'outreach.on' : 'outreach.off'))}</span></div>`
      : `
      <div class="outreach">
        <span class="${on ? 'on' : 'muted'}">${esc(t(locale, on ? 'outreach.on' : 'outreach.off'))}</span>
        ${channel === 'whatsapp' && !on
          ? `<p class="muted warn-line">${esc(t(locale, 'outreach.warn.whatsapp'))}</p>` : ''}
        <form method="post" action="/app/channels/outreach" class="inline">
          <input type="hidden" name="channel" value="${esc(channel)}" />
          <input type="hidden" name="enabled" value="${on ? 'false' : 'true'}" />
          <button class="btn${on ? ' stop' : ''}" type="submit" onclick="return confirm(this.dataset.confirm)"
            data-confirm="${esc(t(locale, on ? 'outreach.turnOffConfirm' : 'outreach.turnOnConfirm', {
              channel: t(locale, `reach.channel.${channel}` as MessageKey) }))}"
            >${esc(t(locale, on ? 'outreach.turnOff' : 'outreach.turnOn'))}</button>
        </form>
        ${/* Phase 9 (V1-436) — while what the channel requires is not all in
             place, the send gate refuses every first message whatever this
             switch says. Turning it on early is still the owner's choice (it
             takes effect once the list is done), so the switch stays; the
             line beside it says what pressing it does now. */ ''}${decision.ok ? ''
          : `<p class="muted warn-line">${esc(t(locale, on ? 'outreach.onNotYet' : 'outreach.notYet', { name: assistantName(locale) }))}</p>`}
        ${decision.ok && !(onPage && channel === 'email') ? capForm(locale, channel, caps.get(channel) ?? null, onPage) : ''}
      </div>`;

    // M40.1 — the domain block sits under e-mail's requirement list, because
    // that requirement is the only thing she can do anything about here.
    const dom = channel === 'email' ? renderDomain(locale, domain, new Date(), viewer, onPage ? { form: false } : {}) : '';

    // Jury fix S4 (SELLER-19) — what the place allows is a sentence, not a pill that looks like a button.
    return `<div class="card reach">
      <div class="ch-h"><span class="ch-name">${esc(t(locale, `reach.channel.${channel}` as MessageKey))}</span></div>
      <p class="ch-cold${tone === 'ok' ? ' ok' : ''}">${esc(headline)}</p>
      <!-- What this product can do comes FIRST. The e-mail card put it after
           the whole DNS form, so a page of work read as available and the line
           saying it was not landed under the Save button. -->
      ${notHere}${reqs}${dom}${window}${instead}${connect}${toggle}
    </div>`;
  }).join('');

  const title = esc(shown.length === 1 ? t(locale, 'reach.title.one', { channel: t(locale, `reach.channel.${shown[0]!}` as MessageKey) }) : t(locale, 'reach.title'));
  // UI Block 7 (F34) — on WhatsApp's own screen what the place allows is reference: folded under its name, so the
  // connection comes first. Open whenever it holds the owner's switch for writing first, so no control is hidden.
  if (onPage) return `<section class="set-sec" id="reach"><h2 class="set-h">${title}</h2><p class="set-help">${esc(t(locale, 'reach.intro'))}</p>${rows}</section>`;
  if (fold) {
    const holdsSwitch = shown.some((c) => canBeEnabled(c)) && outreachShown();
    return `<details class="sa-subject ch-fold" id="reach"${holdsSwitch ? ' open' : ''}><summary><span class="sa-sum"><span class="sa-sname">${title}</span><span class="sa-now">${esc(t(locale, 'reach.intro'))}</span></span></summary>
    <div class="sa-body">${rows}</div>
  </details>`;
  }
  return `<div class="block">
    <h2>${title}</h2>
    <p class="muted ch-desc">${esc(t(locale, 'reach.intro'))}</p>
    ${rows}
  </div>`;
}


/**
 * C9 / C10 — connecting the account buyers write to, on a channel where
 * answering is the whole story. Connected through Meta's login, it says AS
 * WHOM, and the owner can disconnect it here; a token Meta refused says so
 * and offers the login again. Connecting goes to the login when this
 * installation offers one, else (C9) posts the host's own account. Without an
 * account in the host's settings there is no button.
 */
function inboundConnect(locale: Locale, channel: OutreachChannel, link: InboundLink | undefined, viewer: Viewer, noDisconnect = false): string {
  if (!CHANNEL_REGISTRY[channel].availableHere || !link?.configured) return '';
  const loginButton = (key: 'reach.inbound.connectMeta' | 'reach.inbound.connect') => viewer.isOwner
    ? (link.connectHref
      ? `<form method="get" action="${esc(link.connectHref)}" class="inline">
          <button class="btn" type="submit">${esc(t(locale, key))}</button></form>`
      : `<form method="post" action="/app/channels/${esc(channel)}/connect" class="inline">
          <button class="btn" type="submit">${esc(t(locale, 'reach.inbound.connect'))}</button></form>`)
    : `<div class="muted win">${esc(t(locale, 'staff.ownerDecides'))}</div>`;
  return link.connected
    ? `${link.connectedAs
        ? `<div class="muted win">${esc(t(locale, 'reach.inbound.connectedAs', { page: link.connectedAs }))}</div>`
        : `<div class="muted win">${esc(t(locale, 'reach.inbound.connected', { name: assistantName(locale) }))}</div>`}
      ${link.needsAttention ? `<div class="warn-line">${esc(t(locale, 'reach.inbound.attention'))}</div>${loginButton('reach.inbound.connectMeta')}` : ''}
      ${!link.connectedAs && !link.needsAttention && link.connectHref && viewer.isOwner
        // Connected through the HOST's account (C9), with the login now
        // offered: she may still connect her own Page here, and the row
        // moves from the environment's account to hers.
        ? loginButton('reach.inbound.connectMeta') : ''}
      ${link.connectedAs && viewer.isOwner && !link.needsAttention && !noDisconnect
        ? `<form method="post" action="/app/connect/meta/disconnect" class="inline">
            <button class="btn" type="submit" onclick="return confirm(this.dataset.confirm)"
              data-confirm="${esc(t(locale, 'reach.inbound.disconnectConfirm', { page: link.connectedAs }))}">${esc(t(locale, 'reach.inbound.disconnect'))}</button></form>` : ''}`
    : `${link.noInstagram ? `<div class="muted win">${esc(t(locale, 'reach.inbound.noInstagram'))}</div>` : ''}
      ${loginButton(link.connectHref ? 'reach.inbound.connectMeta' : 'reach.inbound.connect')}`;
}

/**
 * C9 / C10 — one of the channels a buyer starts, as the page sees it.
 * `configured`: something here can connect it — the host's account (C9) or
 * Meta's login (C10). `connectHref`: the login, when this installation offers
 * it; absent, the C9 button posts the host's account. `connectedAs`: the Page
 * or handle she connected herself, which is also what makes it hers to
 * disconnect here.
 */
export type InboundLink = {
  readonly configured: boolean;
  readonly connected: boolean;
  readonly connectHref?: string;
  readonly connectedAs?: string;
  /** Meta refused the token: connect again. */
  readonly needsAttention?: boolean;
  /** Her Page is connected but has no Instagram account linked. */
  readonly noInstagram?: boolean;
};


/**
 * THE WARMTH RUN, phase 9 (w4-business-assistant-05, -07; w4-whole-15) —
 * CHANNELS ARE SCREENS, ONE PER CHANNEL. The Channels page was one 4,000 px
 * page (about eight phone screens) under a menu of the same name. Its one
 * home is My business › Where customers reach you (`CHANNELS_HOME`, a menu:
 * a row per channel, the alert number, what is not available yet); each row
 * opens a screen named for what it holds, with every control and notice the
 * page held:
 *
 *   whatsapp   the connection (connect, test, disconnect, reconnect, the
 *              number, the name, writing after 24 hours) and what WhatsApp
 *              allows (its three requirements, writing first);
 *   meta       Instagram and Messenger together — one Facebook Page connects
 *              both: where Meta's review stands, the rules said once, each
 *              account's connection, what works instead, and the steps of
 *              connecting a Page ("Your Facebook Page and Instagram");
 *   email      the mail accounts and what e-mail allows (the sending domain,
 *              writing first);
 *   alerts     the owner's own WhatsApp number for alerts.
 *
 * `/app/channels` itself answers with the home (app.ts), so an old link or a
 * notice sent there still lands; every action lands on the screen of its
 * control.
 */
export type ChannelScreen = 'whatsapp' | 'meta' | 'email' | 'alerts' | 'chat' | 'telegram' | 'tiktok' | 'tiktok_shop';
export const CHANNEL_SCREENS: readonly ChannelScreen[] = ['whatsapp', 'meta', 'email', 'alerts', 'chat', 'telegram', 'tiktok', 'tiktok_shop'];
export const CHANNELS_HOME = '/app/settings/channels';
/** F47 — a channel this installation does not offer: a state of its own, and where the others are. */
const notOffered = (locale: Locale, why: string): string =>
  stateBlock('unavailable', { heading: t(locale, 'state.channel.h'), body: why, nextHtml: stateNext(CHANNELS_HOME, t(locale, 'nav.channels')) });
export const channelScreenHref = (s: ChannelScreen): string => s==='alerts'?'/app/settings/personal/notifications#whatsapp'
  : s==='tiktok_shop'?'/app/settings/channels/tiktok-shop':`/app/settings/channels/${s}`;
/** The screen a channel's own controls are on. */
export const screenOfChannel = (c: OutreachChannel): ChannelScreen =>
  c === 'email' ? 'email' : c === 'instagram' || c === 'messenger' ? 'meta' : c === 'web_chat' ? 'chat' : c === 'telegram' ? 'telegram'
    : c === 'tiktok' ? 'tiktok' : c === 'tiktok_shop' ? 'tiktok_shop' : 'whatsapp';
const CHANNEL_SCREEN_TITLE: Readonly<Record<ChannelScreen, MessageKey>> = {
  whatsapp: 'reach.channel.whatsapp', meta: 'meta.panel.title', email: 'reach.channel.email', alerts: 'channels.alerts.title',
  chat: 'ws.title', telegram: 'reach.channel.telegram', tiktok: 'reach.channel.tiktok', tiktok_shop: 'reach.channel.tiktok_shop',
};
/** Each screen's heading — the home's row for it says the same words, and so does the tab. */
export const channelScreenTitle = (locale: Locale, s: ChannelScreen): string => t(locale, CHANNEL_SCREEN_TITLE[s]);

/** What a screen is given beyond the page's own data, read by the route. */
export type ChannelScreenParts = {
  /** E-mail — the mail accounts, already rendered (`renderAccounts(…, 'mail')`). */
  readonly accountsHtml?: string;
  /** C9 / C10 — the channels a buyer starts: configured by the host, connected by her. */
  readonly inbound?: ReadonlyMap<OutreachChannel, InboundLink>;
  /** CH1 — "Your Facebook Page and Instagram", already rendered: each step of connecting a Page. */
  readonly yourAccountsHtml?: string;
  /** CH4 — where Nomi stands with Meta, the same for every workspace. */
  readonly metaReview?: MetaReview | null;
  /** Rule 104 — E-mail: the mailbox connected here, which the owner may disconnect in the danger zone. */
  readonly mailDisconnect?: { readonly address: string } | null;
  /** Rule 104 — E-mail: what was typed when its one Save was refused, with the refusal under its field. */
  readonly emailKept?: EmailKept;
  /** S7 — the business's chat page: its address while it is on (null: off), and whether this host can serve one. */
  readonly chatPage?: { readonly url: string | null; readonly served: boolean };
  /** Rule 173 — the chat on the business's own site: its look, the shop's name and logo, what a refused Save kept. */
  readonly website?: WebsiteParts;
  /** S7 — Telegram: the business's start link while it is on (null: off), and whether this host has the bot. */
  readonly telegram?: { readonly url: string | null; readonly served: boolean; readonly greeting?: string };
  /** 0215 — TikTok: whether this host offers it, and the account she connected (null: none). */
  readonly tiktok?: {
    readonly served: boolean;
    readonly account: { readonly username: string; readonly needsAttention: boolean; readonly euMessages: number; readonly euLastAt: Date | null } | null;
  };
  /** Rule 201 — TikTok Shop: whether this host offers it, and the shop she connected (null: none). */
  readonly tiktokShop?: {
    readonly served: boolean;
    readonly account: { readonly shopName: string; readonly region: string; readonly needsAttention: 'revoked' | 'refused' | 'removed' | null } | null;
  };
};

/**
 * 0215 — TikTok's screen (docs/guides/TIKTOK-CHANNEL.md, surface A): what it does, what the account must be, TikTok's own
 * limits in plain words, the account connected (or that TikTok no longer accepts the access), the messages from the
 * EEA, Switzerland or the UK that TikTok gives Nomi nothing to read from, and the owner's Connect / Disconnect.
 * Staff see the same and that the owner decides. Where this host has no TikTok app, it says so and offers nothing.
 */
function tiktokScreen(locale: Locale, viewer: Viewer, p: NonNullable<ChannelScreenParts['tiktok']>): string {
  const name = assistantName(locale);
  const lede = `<p class="lede">${esc(t(locale, 'channels.tiktok.lede', { name }))}</p>`;
  if (!p.served) return `${lede}${notOffered(locale, t(locale, 'channels.tiktok.notHere'))}`;
  const a = p.account;
  const state = !a ? `<p><span class="pill">${esc(t(locale, 'connect.state.notConnected'))}</span></p>`
    : a.needsAttention ? `<p role="status"><span class="pill warn">${esc(t(locale, 'connect.state.attention'))}</span> ${esc(t(locale, 'channels.tiktok.attention'))}</p>`
      : `<p><span class="pill ok">${esc(t(locale, 'connect.state.connected'))}</span>${a.username ? ` <bdi>@${esc(a.username)}</bdi>` : ''}</p>`;
  const eu = a && a.euMessages > 0
    ? `<p role="status">${esc(t(locale, 'channels.tiktok.eu', { count: String(a.euMessages), date: a.euLastAt ? show.date(locale, a.euLastAt) : '' }))}</p>` : '';
  const control = !viewer.isOwner ? `<p class="caption">${esc(t(locale, 'staff.ownerDecides'))}</p>`
    : !a || a.needsAttention
      ? `<form method="get" action="/app/connect/tiktok/start" class="inline"><button class="btn send" type="submit">${esc(t(locale, a ? 'channels.tiktok.again' : 'channels.tiktok.connect'))}</button></form>`
      : `<form method="post" action="/app/connect/tiktok/disconnect" class="inline"><button class="btn ghost" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'channels.tiktok.disconnectAsk'))}">${esc(t(locale, 'channels.tiktok.disconnect'))}</button></form>`;
  return `${lede}${state}${eu}
    <p class="caption">${esc(t(locale, 'channels.tiktok.needs'))}</p>
    <p class="caption">${esc(t(locale, 'channels.tiktok.rules'))}</p>
    ${control}`;
}

/**
 * Rule 201 — TikTok Shop's screen (docs/guides/TIKTOK-CHANNEL.md, surface B): what it does, whose account connects, the
 * buyer-writes-first rule, the shop connected (or that TikTok Shop no longer accepts the access, or the seller removed
 * the app), and the owner's Connect / Disconnect. Staff see the same and that the owner decides. Where this host has
 * no TikTok Shop app, it says so and offers nothing.
 */
function tiktokShopScreen(locale: Locale, viewer: Viewer, p: NonNullable<ChannelScreenParts['tiktokShop']>): string {
  const name = assistantName(locale);
  const lede = `<p class="lede">${esc(t(locale, 'channels.tiktok_shop.lede', { name }))}</p>`;
  if (!p.served) return `${lede}${notOffered(locale, t(locale, 'channels.tiktok_shop.notHere'))}`;
  const a = p.account;
  const shown = a ? [a.shopName, a.region].filter(Boolean).join(' · ') : '';
  const state = !a ? `<p><span class="pill">${esc(t(locale, 'connect.state.notConnected'))}</span></p>`
    : a.needsAttention ? `<p role="status"><span class="pill warn">${esc(t(locale, 'connect.state.attention'))}</span> ${
      esc(t(locale, a.needsAttention === 'removed' ? 'channels.tiktok_shop.removed' : 'channels.tiktok_shop.attention'))}</p>`
      : `<p><span class="pill ok">${esc(t(locale, 'connect.state.connected'))}</span>${shown ? ` <bdi>${esc(shown)}</bdi>` : ''}</p>`;
  const control = !viewer.isOwner ? `<p class="caption">${esc(t(locale, 'staff.ownerDecides'))}</p>`
    : !a || a.needsAttention
      ? `<form method="get" action="/app/connect/tiktok-shop/start" class="inline"><button class="btn send" type="submit">${esc(t(locale, a ? 'channels.tiktok_shop.again' : 'channels.tiktok_shop.connect'))}</button></form>`
      : `<form method="post" action="/app/connect/tiktok-shop/disconnect" class="inline"><button class="btn ghost" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'channels.tiktok_shop.disconnectAsk'))}">${esc(t(locale, 'channels.tiktok_shop.disconnect'))}</button></form>`;
  return `${lede}${state}
    <p class="caption">${esc(t(locale, 'channels.tiktok_shop.needs'))}</p>
    <p class="caption">${esc(t(locale, 'channels.tiktok_shop.rules', { name }))}</p>
    ${control}`;
}

/**
 * S7 — the chat page's screen, and Telegram's: what it is, whether it answers, the address to share while it does, and
 * the owner's switch (it lets the assistant answer there: going live, rule 11). Staff see the same and that the owner
 * decides. Where the host cannot serve it (no messaging path; for Telegram, no bot), it says so and offers nothing.
 */
function chatScreen(locale: Locale, viewer: Viewer, p: { readonly url: string | null; readonly served: boolean; readonly greeting?: string }, which: 'chat' | 'telegram', site?: WebsiteParts): string {
  const k = (s: string) => `channels.${which}.${s}` as MessageKey;
  const name = assistantName(locale);
  if (!p.served) return `<p class="lede">${esc(t(locale, k('lede'), { name }))}</p>${notOffered(locale, t(locale, k('notHere')))}`;
  const on = p.url !== null;
  const control = viewer.isOwner
    ? `<form method="post" action="/app/channels/${which}" class="inline"><input type="hidden" name="on" value="${on ? '0' : '1'}" />
        <button class="btn${on ? ' ghost' : ' send'}" type="submit"${on ? ` onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, k('offAsk')))}"` : ''}>${esc(t(locale, on ? k('turnOff') : k('turnOn')))}</button></form>`
    : `<p class="caption">${esc(t(locale, 'staff.ownerDecides'))}</p>`;
  // UI Block 7 (F34) — beside each code, Copy (the address as a full link, wherever the page is open); and for the chat
  // page, Open: the page itself in a new tab, which is how an owner sees what a customer sees. Where the browser gives
  // no clipboard, Copy selects the code instead and says so. The behaviour is the shared script's (`copying` in
  // liveScript.ts), not an inline handler: inside one, `document` is on the scope chain, so `URL` was document.URL.
  const tools = (code: string, abs: boolean, open: boolean): string => `<div class="ch-tools">
      <button class="btn" type="button" data-copy="${esc(code)}"${abs ? ' data-abs="1"' : ''} data-said="${esc(t(locale, 'ch.copied'))}" data-select="${esc(t(locale, 'ch.copySelected'))}">${icon('copy')}<span>${esc(t(locale, 'ch.copy'))}</span></button>
      ${open ? `<a class="ch-open" href="${esc(code)}" target="_blank" rel="noopener">${icon('external')}<span>${esc(t(locale, 'ch.open'))}</span></a>` : ''}
      <span class="caption ch-said" role="status"></span>
    </div>${open ? `<p class="caption">${esc(t(locale, 'ch.openNote'))}</p>` : ''}`;
  const code = (text: string, abs: boolean, open: boolean) =>
    `<div class="ch-code"><p class="issued"><span class="code" dir="ltr">${esc(text)}</span></p>${tools(text, abs, open)}</div>`;
  return `<p class="lede">${esc(t(locale, k('lede'), { name }))}</p>
    <p><span class="pill${on ? ' ok' : ''}">${esc(t(locale, on ? k('on') : k('off')))}</span></p>
    ${on ? `<p>${esc(t(locale, k('share')))}</p>${code(p.url!, true, which === 'chat')}` : ''}
    ${which === 'telegram' && p.greeting ? `<p class="caption">${esc(t(locale, 'channels.telegram.greetingWritten'))}</p><blockquote dir="auto">${esc(p.greeting)}</blockquote>` : ''}
    ${on && which === 'chat' ? (site ? websiteSections(locale, site, p.url!, (c) => tools(c, false, false), viewer.isOwner)
      : `<p>${esc(t(locale, 'channels.chat.embed'))}</p>${code(`<script src="${p.url!}/widget.js" async></script>`, false, false)}`) : ''}
    ${control}`;
}

/** The WhatsApp connection: where it stands, the number and its name, what to do, and writing after 24 hours. */
function whatsappCard(data: ChannelsData, locale: Locale, viewer: Viewer, page = false): string {
  const w = data.whatsapp;
  const own = data.waOwn ?? null;
  // Rule 104 — on the channel's own page Disconnect is in the danger zone (`whatsappDanger`), last on the page.
  const disconnectHere = !page;
  // WA — her own number: connected through Meta's window, disconnected the same way, and connected again when Meta stopped accepting it.
  const ownActions = own && viewer.isOwner
    ? (own.needsAttention
      ? `<p class="perr" role="alert">${esc(t(locale, 'channel.wa.needsAttention'))}</p>${deeper('/app/connect/whatsapp/start', t(locale, 'channel.wa.reconnect'))}`
      : !disconnectHere ? '' : `<form method="post" action="/app/connect/whatsapp/disconnect" style="display:inline"><button class="btn danger" type="submit" onclick="return confirm(this.dataset.confirm)"
           data-confirm="${esc(t(locale, 'channel.wa.disconnectConfirm'))}">${esc(t(locale, 'channel.action.disconnect'))}</button></form>`)
    : null;
  // w4-whole-11 — connected by the one definition, while this installation
  // carries no WhatsApp message: said, with nothing for the owner to press.
  const wiredOnly = !w.connected && data.wiredOnly === true;
  // Phase 4 — the number's lifecycle is the owner's; staff see whose it is.
  const actions = ownActions !== null ? ownActions
    : wiredOnly ? ''
    : !viewer.isOwner && (w.connected || w.status === 'disconnected')
    ? `<div class="muted ch-desc">${esc(t(locale, 'staff.ownerDecides'))}</div>`
    : w.connected
    ? `<form method="post" action="/app/channels/whatsapp/test" style="display:inline"><button class="btn">${esc(t(locale, 'channel.action.test'))}</button></form>${!disconnectHere ? '' : `
       <form method="post" action="/app/channels/whatsapp/disconnect" style="display:inline"><button class="btn danger" type="submit" onclick="return confirm(this.dataset.confirm)"
         data-confirm="${esc(t(locale, 'channel.action.disconnectConfirm'))}">${esc(t(locale, 'channel.action.disconnect'))}</button></form>`}`
    : w.status === 'disconnected'
      ? `<form method="post" action="/app/channels/whatsapp/reconnect" style="display:inline"><button class="btn send">${esc(t(locale, 'channel.action.reconnect'))}</button></form>`
      // WA — with Embedded Signup set up, every business connects its OWN
      // number; the installation's is never offered to a stranger.
      : data.waSelfServe && !viewer.isOwner
        ? `<div class="muted ch-desc">${esc(t(locale, 'staff.ownerDecides'))}</div>`
      : data.waSelfServe
        // Jury fix S4 (SELLER-4) — what the number must be is said first, before the step that asks for it.
        ? `<p class="ch-need">${esc(t(locale, 'channel.wa.connectOwn.lede'))}</p>
           ${deeper('/app/connect/whatsapp/start', t(locale, 'channel.wa.connectOwn'))}`
      // G3 — with a number configured, Connect DOES it; the guide is only for
      // an installation that has no number yet.
      : data.canConnect && !viewer.isOwner
        ? `<div class="muted ch-desc">${esc(t(locale, 'staff.ownerDecides'))}</div>`
      : data.canConnect
        ? `<form method="post" action="/app/channels/whatsapp/connect" style="display:inline"><button class="btn send">${esc(t(locale, 'channel.action.connectNumber'))}</button></form>
           <div class="muted ch-desc">${esc(t(locale, 'channel.connect.configured', { name: assistantName(locale) }))}</div>`
        // Phase 9 (new-17) — connecting is the page's main act: its one filled button.
        : viewer.isOwner
          ? `<form method="get" action="/app/channels/whatsapp/connect" class="inline"><button class="btn send" type="submit">${esc(t(locale, 'channel.connect.title'))}</button></form>`
          : deeper('/app/channels/whatsapp/connect', t(locale, 'channel.action.connect'));

  // Phase 4 — the pill's ✓ is the stylesheet's (`.pill.ok`), not a second one in the words.
  const pill = w.connected || wiredOnly ? esc(t(locale, 'channel.status.connected')) : esc(t(locale, `channel.status.${w.status}` as MessageKey));
  // Phase 9 — amber ○ is for a connection that needs the owner; a number never
  // connected waits on nothing, so it takes the plain pill (new-01, V1-441).
  const tone = w.connected || wiredOnly ? 'ok' : w.status === 'not_connected' ? 'stop' : 'warn';
  // The screen's heading is the channel's name: the card says where it stands.
  return `
    <div class="card ch" id="whatsapp">
      <div class="ch-h"><span class="pill ${tone}">${pill}</span></div>
      <div class="muted ch-desc">${esc(wiredOnly ? t(locale, 'golive.waNoProvider')
        : t(locale, w.connected ? 'channel.whatsapp.desc' : 'channel.whatsapp.desc.none', { name: assistantName(locale) }))}</div>
      ${w.connected ? `<div class="ch-info">
        ${own?.display ? `<div><span class="muted">${esc(t(locale, 'channel.field.number'))}</span> <bdi dir="ltr">${esc(own.display)}</bdi></div>`
          : w.displayId ? `<div><span class="muted">${esc(t(locale, 'channel.field.number'))}</span> ${esc(w.displayId)}</div>` : ''}
        ${own?.verifiedName ? `<div><span class="muted">${esc(t(locale, 'channel.wa.name'))}</span> <bdi>${esc(own.verifiedName)}</bdi> · ${esc(t(locale, nameStatusKey(own.nameStatus)))}</div>` : ''}
        ${w.lastActivityAt ? `<div><span class="muted">${esc(t(locale, 'channel.field.lastMessage'))}</span> ${esc(show.when(locale, w.lastActivityAt, new Date()))}</div>` : ''}
        <div><span class="muted">${esc(t(locale, 'channel.field.health'))}</span> ${esc(w.healthOk ? t(locale, 'channel.health.ok') : t(locale, 'channel.health.attention'))}</div>
      </div>` : ''}
      ${w.problem ? problemBlock(locale, w.problem) : ''}
      ${actions ? `<div class="ch-acts">${actions}</div>` : ''}
      ${own && !own.needsAttention && w.connected ? reopenBlock(locale, data.waTemplates ?? [], viewer.isOwner) : ''}
    </div>`;
}

/**
 * Rule 104 — WhatsApp's danger zone: Disconnect, for the owner, where the card offered it — the business's own
 * number (through Meta's window) or the installation's. The same routes and the same questions as before.
 */
function whatsappDanger(data: ChannelsData, locale: Locale, viewer: Viewer): DangerRow[] {
  if (!viewer.isOwner) return [];
  const own = data.waOwn ?? null;
  const row = (action: string, confirm: MessageKey): DangerRow => ({
    title: t(locale, 'reach.channel.whatsapp'), what: t(locale, 'set.wa.disconnect.what'), action,
    verb: t(locale, 'channel.action.disconnect'), confirm: t(locale, confirm), id: 'disconnect' });
  if (own) return own.needsAttention ? [] : [row('/app/connect/whatsapp/disconnect', 'channel.wa.disconnectConfirm')];
  return data.whatsapp.connected ? [row('/app/channels/whatsapp/disconnect', 'channel.action.disconnectConfirm')] : [];
}

/**
 * Instagram and Messenger — one Facebook Page connects both, so they share a
 * screen. What only one of them could say is said once (w4-business-assistant-15):
 * where Meta's review stands and the two channels' rules (nobody writes first
 * there), then each account's connection, then what works instead.
 */
function metaScreen(locale: Locale, viewer: Viewer, parts: ChannelScreenParts): string {
  const name = assistantName(locale);
  const inbound = parts.inbound ?? new Map<OutreachChannel, InboundLink>();
  const review = parts.metaReview ?? null;
  // Jury fix S4 (STRAT-5) — three states, each said plainly: approved; asked and waiting for Meta; not asked yet.
  const said = review === null ? ''
    : review.state === 'approved'
      ? `${signalMark('ok')} ${esc(t(locale, 'meta.panel.approved', { date: show.date(locale, review.on) }))}`
      : review.state === 'reviewing'
        ? `<span class="pill warn">${esc(t(locale, 'chs.waitingMeta'))}</span></p><p class="set-help">${esc(t(locale, 'meta.panel.reviewing'))}`
        : `<span class="pill stop">${esc(t(locale, 'chs.meta.notAskedWord'))}</span></p><p class="set-help">${esc(t(locale, 'chs.meta.notAsked'))}`;
  const card = (channel: 'instagram' | 'messenger'): string => {
    const link = inbound.get(channel);
    const here = CHANNEL_REGISTRY[channel].availableHere && link?.configured === true;
    // Jury fix S4 — one word per state: a connection Meta no longer accepts is "Not connected", and the line under it
    // says to connect it again; one this installation cannot connect is "Coming soon".
    const state: MessageKey = link?.connected ? (link.needsAttention ? 'connect.state.notConnected' : 'connect.state.connected')
      : here ? 'connect.state.notConnected' : 'connect.state.notHere';
    const tone = link?.connected ? (link.needsAttention ? 'warn' : 'ok') : 'stop';
    return `<div class="card reach" id="${channel}">
      <div class="ch-h"><span class="ch-name">${esc(t(locale, `reach.channel.${channel}` as MessageKey))}</span>
        <span class="pill ${tone}">${esc(t(locale, state))}</span></div>
      ${/* The second test (2026-11-26) - the pill above says "not set up here yet"; nothing under it says it again. */ ''}${here || link?.connected ? inboundConnect(locale, channel, link, viewer, true) : ''}
    </div>`;
  };
  const instead = CHANNEL_REGISTRY.instagram.instead;
  // Rule 104 — Disconnect is the page's danger zone, once (one Page carries both accounts), with its question.
  const as = (['messenger', 'instagram'] as const).map((c) => inbound.get(c)).find((l) => l?.connectedAs && !l.needsAttention)?.connectedAs;
  const danger = dangerZone(locale, as && viewer.isOwner ? [{
    title: t(locale, 'meta.panel.title'), what: t(locale, 'set.meta.disconnect.what'), action: '/app/connect/meta/disconnect',
    verb: t(locale, 'reach.inbound.disconnect'), confirm: t(locale, 'reach.inbound.disconnectConfirm', { page: as }), id: 'disconnect' }] : []);
  return `<section class="set-sec" id="ig-messenger">
      <h2 class="set-h">${esc(t(locale, 'set.meta.rules'))}</h2>
      ${said ? `<p class="stateline">${said}</p>` : ''}
      <ul class="frules">
        <li>${esc(t(locale, 'meta.rules.window', { name }))}</li>
        <li>${esc(t(locale, 'meta.rules.first', { name }))}</li>
        <li>${esc(t(locale, 'meta.rules.media', { name }))}</li>
      </ul>
      ${deeper('/app/help/meta', t(locale, 'meta.panel.help'))}
    </section>
    <section class="set-sec reach" id="connection">
      <h2 class="set-h">${esc(t(locale, 'ch.k.connection'))}</h2>
      ${card('instagram')}${card('messenger')}
      <div class="instead"><span class="muted">${esc(t(locale, 'reach.instead.title'))}</span>
        <ul>${instead.map((i) => `<li>${esc(t(locale, `reach.instead.${i}` as MessageKey, { name }))}</li>`).join('')}</ul></div>
    </section>
    ${parts.yourAccountsHtml ?? ''}
    <p><a class="deeper" href="/app/channels/instagram/comments">${sayOnPage(locale, 'igComments.title')}${GO}</a></p>
    ${danger}`;
}

/**
 * The home's foot: what customers cannot reach the business on yet, "Coming soon", each a name of its own, isolated,
 * so Arabic never reorders a Latin one; and what connecting never does. Jury fix S4 (SELLER-18): the list is the
 * places this installation cannot connect (they are no longer tiles on the board); WeChat, WeCom and RED are gone.
 */
export function channelsFoot(locale: Locale, soon: readonly string[] = []): string {
  return `${soon.length ? `<p class="muted small">${listOfNames(locale, 'channel.soon.note', soon)}</p>` : ''}
    <p class="muted small">${esc(t(locale, 'channel.footer'))}</p>`;
}

/**
 * Phase 9 (w4-business-assistant-09) — "Not available yet: A, B and C" with
 * each name whole: a name with its own brackets ("Outlook (Microsoft 365)")
 * stays one unit in a right-to-left line, its brackets the right way round.
 */
export function listOfNames(locale: Locale, key: MessageKey, names: readonly string[]): string {
  const marks = names.map((_, i) => `\u0001${i}\u0002`);
  const said = esc(t(locale, key, { list: new Intl.ListFormat(locale, { type: 'conjunction' }).format(marks) }));
  return said.replace(/\u0001(\d+)\u0002/g, (_, i: string) => `<bdi>${esc(names[Number(i)] ?? '')}</bdi>`);
}

export function renderChannelScreen(
  screen: ChannelScreen, data: ChannelsData, locale: Locale, flash: Flash | null, viewer: Viewer = OWNER_VIEW,
  parts: ChannelScreenParts = {},
): string {
  // Rule 104 — the one template: the title is the menu's label, ONE line under it, sections, the page's one Save
  // where it has fields, and Disconnect in the danger zone, last. The three channels that come and go keep their
  // screens as they were (their menu items return with them).
  const LEDE: Partial<Record<ChannelScreen, MessageKey>> = { whatsapp: 'set.wa.lede', meta: 'set.meta.lede', email: 'set.email.lede' };
  const lede = LEDE[screen];
  const head = `${pageHead(channelScreenTitle(locale, screen), lede ? t(locale, lede) : null)}${flashBanner(flash)}`;
  const satisfied = satisfiedRequirements(data.templateState, data.domain, new Date());
  const reach = (c: OutreachChannel) => renderReach(locale, satisfied,
    data.outreach, data.domain, viewer, data.outreachCaps, parts.inbound ?? new Map(), true, [c], 'page');
  const body = (html: string) => `${head}<div class="ch-screen">${html}</div>`;
  switch (screen) {
    case 'whatsapp': {
      // Jury fix S4 (STRAT-17) — a number of the business's own is billed by Meta for every message: said plainly,
      // with the one thing that keeps replies going (a payment method in WhatsApp Manager).
      const fees = data.waSelfServe || data.waOwn ? `<section class="set-sec" id="fees"><h2 class="set-h">${esc(t(locale, 'chs.wa.fees.h'))}</h2>
        <p>${esc(t(locale, 'chs.wa.fees'))}</p><p><strong>${esc(t(locale, 'chs.wa.fees.pay'))}</strong></p></section>` : '';
      return body(`<section class="set-sec" id="connection"><h2 class="set-h">${esc(t(locale, 'ch.k.connection'))}</h2>${whatsappCard(data, locale, viewer, true)}</section>${fees}${reach('whatsapp')}${dangerZone(locale, whatsappDanger(data, locale, viewer))}`);
    }
    case 'email': {
      // The day's ceiling is a field only where a first e-mail can leave (as the card decided it before).
      const capShown = viewer.isOwner && outreachShown() && canBeEnabled('email') && mayInitiate('email', satisfied).ok;
      const mail = parts.mailDisconnect && viewer.isOwner ? [{
        title: t(locale, 'reach.channel.email'), what: t(locale, 'set.email.disconnect.what'), action: '/app/connect/mail/disconnect',
        verb: t(locale, 'connect.action.disconnect'), confirm: t(locale, 'connect.action.disconnectConfirm', { address: parts.mailDisconnect.address }), id: 'disconnect' }] : [];
      // Jury fix S4 (SELLER-19) — the accounts first; the sending domain and its records are behind "Advanced", open
      // only once a domain is saved or a field came back refused.
      const open = data.domain !== null || parts.emailKept !== undefined;
      const advanced = `<details class="sa-subject ch-fold" id="advanced"${open ? ' open' : ''}><summary><span class="sa-sum"><span class="sa-sname">${
        esc(t(locale, 'chs.email.advanced'))}</span><span class="sa-now">${esc(t(locale, 'chs.email.advanced.why'))}</span></span></summary>
        <div class="sa-body">${reach('email')}${viewer.isOwner
        ? emailSaveForm(locale, data.domain, { shown: capShown, value: data.outreachCaps?.get('email') ?? null }, parts.emailKept ?? {}) : ''}</div></details>`;
      return body(`${parts.accountsHtml ?? ''}${advanced}${dangerZone(locale, mail)}`);
    }
    case 'meta': return body(metaScreen(locale, viewer, parts));
    // The number's home is Notifications (its `#whatsapp` section); this draws the same section for any caller left.
    case 'alerts': { const number = notificationNumberSection(data, locale, viewer); return body(viewer.isOwner ? saveForm('/app/settings/owner-phone', `${number}${saveActs(locale)}`) : number); }
    case 'chat': return body(chatScreen(locale, viewer, parts.chatPage ?? { url: null, served: false }, 'chat', parts.website));
    case 'telegram': return body(chatScreen(locale, viewer, parts.telegram ?? { url: null, served: false }, 'telegram'));
    case 'tiktok': return body(tiktokScreen(locale, viewer, parts.tiktok ?? { served: false, account: null }));
    case 'tiktok_shop': return body(tiktokShopScreen(locale, viewer, parts.tiktokShop ?? { served: false, account: null }));
  }
}

/**
 * The page for an installation that can connect no number by itself (no
 * Embedded Signup, no configured number — the Channels card links here only
 * then). Phase 9: it described a Test button and switches it did not have,
 * and its first step had nothing to type into. Now the first step IS the
 * page: the number goes to Nomi's team by mail (`notifyOperatorOfWhatsAppNumber`),
 * and the steps say only what happens. Without a mailer it names the address
 * to write to, and without that, plainly that it is not open yet.
 */
export type ConnectGuideOptions = {
  readonly viewer?: Viewer;
  /** The installation can mail its operator. */
  readonly canAsk?: boolean;
  /** LEGAL_CONTACT_EMAIL, the fallback when it cannot. */
  readonly contact?: string | null;
  /** Sent back: what was typed, and that it was not a number. */
  readonly kept?: string;
  readonly invalid?: boolean;
  readonly flash?: Flash | null;
};

export function renderConnectGuide(locale: Locale, o: ConnectGuideOptions = {}): string {
  const name = assistantName(locale);
  const viewer = o.viewer ?? OWNER_VIEW;
  const act = !viewer.isOwner
    ? `<p class="muted">${esc(t(locale, 'staff.ownerDecides'))}</p>`
    : o.canAsk
      ? `<form method="post" action="/app/channels/whatsapp/ask" class="pform">
          <label class="pq"><span>${esc(t(locale, 'channel.connect.number'))}</span>
            <input name="number" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" required maxlength="32"
                   value="${esc(o.kept ?? '')}"${o.invalid ? ' aria-invalid="true" aria-describedby="number-error" autofocus' : ''} />
            ${o.invalid ? `<p class="perr" role="alert" id="number-error">${esc(t(locale, 'channel.connect.error.number'))}</p>` : ''}</label>
          <button class="btn send" type="submit">${esc(t(locale, 'channel.connect.send'))}</button>
        </form>`
      : o.contact
        ? `<p>${esc(t(locale, 'channel.connect.writeTo', { address: o.contact })).replace(esc(o.contact),
            `<a href="mailto:${esc(o.contact)}"><bdi dir="ltr">${esc(o.contact)}</bdi></a>`)}</p>`
        : `<p class="fwarn">${esc(t(locale, 'channel.connect.unavailable'))}</p>`;
  return `<div class="dhead">${back(channelScreenHref('whatsapp'), t(locale, 'reach.channel.whatsapp'))}</div>
    <h1 class="page">${esc(t(locale, 'channel.connect.title'))}</h1>
    ${flashBanner(o.flash ?? null)}
    <p class="lede">${esc(t(locale, 'channel.connect.intro', { name }))}</p>
    <div class="block">
      <details class="sa-subject ch-fold" id="how" open><summary><span class="sa-sum"><span class="sa-sname">${esc(t(locale, 'ch.howConnect'))}</span></span></summary>
      <div class="sa-body"><ol class="wa-steps">
        <li>${esc(t(locale, 'channel.connect.step1'))}</li>
        <li>${esc(t(locale, 'channel.connect.step2'))}</li>
        <li>${esc(t(locale, 'channel.connect.step3', { page: t(locale, 'nav.channels') }))}</li>
      </ol></div></details>
      ${act}
      <p class="muted">${esc(t(locale, 'channel.connect.note'))}</p>
    </div>`;
}


/** C4.a — the predicate moved to core; re-exported so every caller is unchanged. */
export { satisfiedRequirements };

/**
 * The host's own channels (its WhatsApp number, Page and Instagram account, from the host's settings) for a
 * workspace: all of them for the installation's own workspace, none for any other. Every route and page that
 * offers or connects them asks this (the IDOR audit, 2026-10-08).
 */
export type HostChannels = { readonly number: string | null; readonly instagram: string | null; readonly messenger: string | null };
export function hostChannelsFor(businessId: string, installation: string, host: HostChannels): HostChannels {
  return businessId === installation ? host : { number: null, instagram: null, messenger: null };
}

/**
 * Rule 104 — the owner's WhatsApp number for notifications, as a section of Notifications: its one line of what it
 * is for, and the field (a row of that page's ONE Save) for the owner; a colleague reads whose it is.
 */
export function notificationNumberSection(data: Pick<ChannelsData, 'ownerPhone' | 'country'>, locale: Locale, viewer: Viewer, kept?: { readonly phone: string; readonly invalid: boolean }): string {
  const row = viewer.isOwner ? setRow(locale, {
    label: t(locale, 'settings.alerts.label'), forId: 'ownerphone',
    desc: data.ownerPhone ? t(locale, 'settings.alerts.current', { phone: data.ownerPhone }) : t(locale, 'settings.alerts.none'),
    control: `<input id="ownerphone" name="phone" type="tel" inputmode="tel" dir="ltr" value="${esc(kept?.phone ?? data.ownerPhone ?? '')}" placeholder="${esc(phonePlaceholder(locale, data.country))}"${kept?.invalid ? ' aria-invalid="true"' : ''} />`,
    ...(kept?.invalid ? { error: `<p class="perr" role="alert">${esc(t(locale, 'settings.flash.invalid'))}</p>` } : {}),
  }) : `<p class="muted ch-desc">${esc(t(locale, 'staff.ownerDecides'))}</p>`;
  return setSection({ id: 'whatsapp', title: t(locale, 'settingsArea.whatsapp'), help: t(locale, 'settings.alerts.desc', { name: assistantName(locale) }), rows: [row] });
}
