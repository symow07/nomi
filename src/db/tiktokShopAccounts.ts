import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';

/**
 * Rule 200 (0290) — the TikTok Shop a business connected itself (docs/guides/TIKTOK-CHANNEL.md, surface B). A store,
 * like `tiktokAccounts`: it decides nothing, and the grant arrives sealed and leaves sealed. The grant is ONE sealed
 * credential (the access token, the refresh token and when each ends), so a renewal replaces it whole.
 */
export type TikTokShopAccount = {
  readonly id: string;
  /** The shop every webhook names (`shop_id`): what routes a delivery to this business. */
  readonly shopId: string;
  /** What every call for the shop carries (`shop_cipher`). */
  readonly shopCipher: string;
  readonly shopName: string;
  readonly region: string;
  readonly ciphertext: string;
  readonly connectedBy: string;
  readonly connectedAt: Date;
  /** Set when a call found the grant dead, or the seller removed the app. The owner is asked to connect again. */
  readonly needsAttention: 'revoked' | 'refused' | 'removed' | null;
};

type Row = {
  id: string; shop_id: string; shop_cipher: string; shop_name: string; region: string; token_ciphertext: string;
  connected_by: string; connected_at: Date; last_error: 'revoked' | 'refused' | 'removed' | null;
};
const ofRow = (r: Row): TikTokShopAccount => ({
  id: r.id, shopId: r.shop_id, shopCipher: r.shop_cipher, shopName: r.shop_name, region: r.region, ciphertext: r.token_ciphertext,
  connectedBy: r.connected_by, connectedAt: r.connected_at, needsAttention: r.last_error,
});

export async function liveTikTokShopAccount(tx: Tx, businessId: BusinessId): Promise<TikTokShopAccount | null> {
  const r = (await sql<Row>`
    select id::text as id, shop_id, shop_cipher, shop_name, region, token_ciphertext, connected_by, connected_at, last_error
      from tiktok_shop_accounts where business_id = ${businessId}::uuid and archived_at is null limit 1`.execute(tx)).rows[0];
  return r ? ofRow(r) : null;
}

/**
 * A new connection archives the live one in the same transaction: one shop per business. `shop_taken` is the other
 * index speaking — another business holds that shop, invisible under row security.
 */
export async function connectTikTokShopAccount(
  tx: Tx, businessId: BusinessId,
  input: {
    readonly shopId: string; readonly shopCipher: string; readonly shopName: string; readonly region: string; readonly openId: string;
    readonly ciphertext: string; readonly fingerprint: string; readonly scopes: string; readonly by: string;
  },
): Promise<{ readonly ok: true; readonly id: string } | { readonly ok: false; readonly reason: 'shop_taken' }> {
  await archiveTikTokShopAccount(tx, businessId, input.by);
  try {
    const r = (await sql<{ id: string }>`
      insert into tiktok_shop_accounts (business_id, shop_id, shop_cipher, shop_name, region, open_id, token_ciphertext, fingerprint, scopes, connected_by)
      values (${businessId}::uuid, ${input.shopId}, ${input.shopCipher}, ${input.shopName.slice(0, 120)}, ${input.region.slice(0, 8)},
              ${input.openId}, ${input.ciphertext}, ${input.fingerprint}, ${input.scopes}, ${input.by})
      returning id::text as id`.execute(tx)).rows[0]!;
    return { ok: true, id: r.id };
  } catch (e) {
    // 23505: the shop is live on another business. Nothing else is caught.
    if ((e as { code?: string }).code === '23505') return { ok: false, reason: 'shop_taken' };
    throw e;
  }
}

export async function archiveTikTokShopAccount(tx: Tx, businessId: BusinessId, by: string): Promise<boolean> {
  const r = await sql`update tiktok_shop_accounts set archived_at = now(), archived_by = ${by}
                       where business_id = ${businessId}::uuid and archived_at is null`.execute(tx);
  return Number(r.numAffectedRows ?? 0) > 0;
}

/** A renewed grant: kept at once, whole. */
export async function rotateTikTokShopGrant(tx: Tx, accountId: string, ciphertext: string, fingerprint: string): Promise<void> {
  await sql`update tiktok_shop_accounts set token_ciphertext = ${ciphertext}, fingerprint = ${fingerprint}
             where id = ${accountId}::uuid and archived_at is null`.execute(tx);
}

/** The grant is dead: record it once, so the page asks her and every later send says why. */
export async function markTikTokShopNeedsAttention(tx: Tx, accountId: string, reason: 'revoked' | 'refused'): Promise<void> {
  await sql`update tiktok_shop_accounts set needs_attention_at = coalesce(needs_attention_at, now()), last_error = ${reason}
             where id = ${accountId}::uuid and archived_at is null`.execute(tx);
}

/**
 * The credential row that ROUTES: `resolve_tenant('tiktok_shop', shop_id)` finds the business by the shop, and
 * `secret_ref` names the row that holds the grant rather than holding it.
 */
export async function linkTikTokShopCredential(
  tx: Tx, businessId: BusinessId, input: { readonly accountId: string; readonly shopId: string; readonly actor: string },
): Promise<'linked' | 'shop_taken'> {
  const secretRef = `tiktok_shop_accounts:${input.accountId}`;
  const existing = (await sql<{ id: string }>`
    select id::text as id from channel_credentials where business_id = ${businessId} and channel = 'tiktok_shop' limit 1`.execute(tx)).rows[0];
  let credId: string | undefined;
  try {
    credId = existing
      ? (await sql<{ id: string }>`
          update channel_credentials set external_ref = ${input.shopId}, secret_ref = ${secretRef}, is_active = true
           where id = ${existing.id}::uuid returning id::text as id`.execute(tx)).rows[0]?.id
      : (await sql<{ id: string }>`
          insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine)
          values (${businessId}, 'tiktok_shop', ${input.shopId}, ${secretRef}, 'service')
          on conflict (channel, external_ref) do nothing
          returning id::text as id`.execute(tx)).rows[0]?.id;
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return 'shop_taken';
    throw e;
  }
  if (!credId) return 'shop_taken';
  const channelRow = (await sql<{ id: string }>`
    insert into channels (business_id, kind, status, credential_id, connected_at, disconnected_at, updated_at)
    values (${businessId}, 'tiktok_shop', 'connected', ${credId}::uuid, now(), null, now())
    on conflict (business_id, kind) do update
      set status = 'connected', credential_id = excluded.credential_id, connected_at = now(), disconnected_at = null, updated_at = now()
    returning id::text as id`.execute(tx)).rows[0]!;
  // The audit row names the shop, never the grant that reaches it.
  await sql`
    insert into channel_audit (business_id, channel_id, action, actor, detail)
    values (${businessId}, ${channelRow.id}::uuid, 'connect', ${input.actor},
            ${JSON.stringify({ channel: 'tiktok_shop', accountId: input.shopId, via: 'tiktok_shop_login' })}::jsonb)`.execute(tx);
  return 'linked';
}

/** Disconnect: the credential switches off, so TikTok Shop's next delivery is dropped; nothing is erased. */
export async function unlinkTikTokShopCredential(tx: Tx, businessId: BusinessId, actor: string): Promise<void> {
  await sql`update channel_credentials set is_active = false
             where business_id = ${businessId} and channel = 'tiktok_shop' and secret_ref like 'tiktok_shop_accounts:%'`.execute(tx);
  const row = (await sql<{ id: string }>`
    update channels set status = 'disconnected', disconnected_at = now(), updated_at = now()
     where business_id = ${businessId} and kind = 'tiktok_shop' returning id::text as id`.execute(tx)).rows[0];
  if (row) {
    await sql`insert into channel_audit (business_id, channel_id, action, actor, detail)
              values (${businessId}, ${row.id}::uuid, 'disconnect', ${actor}, ${JSON.stringify({ channel: 'tiktok_shop', via: 'tiktok_shop_login' })}::jsonb)`.execute(tx);
  }
}
