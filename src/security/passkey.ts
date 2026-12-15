import { createHash, createPublicKey, randomBytes, timingSafeEqual, verify, type KeyObject } from 'node:crypto';

/**
 * Rule 195 (0288) — a passkey opens the operator's console (the owner, 2026-12-15: "Passkey, code as backup").
 *
 * The WebAuthn checks, by hand and with Node's own crypto: no library. Registration asks for no attestation
 * (`attestation: 'none'`), so there is no certificate chain to check: the browser hands over the new public key
 * (`getPublicKey()`, SPKI) beside the authenticator data, and adding one needs a live console session already. What a
 * sign-in proves is a signature, by the key kept at registration, over this installation's rp id, a user-verified
 * gesture and the one-time challenge the server issued:
 *
 *   clientDataJSON  type, the challenge, this site's origin (never a cross-origin frame);
 *   authenticatorData  sha256(rp id), user present AND verified (Touch ID, a PIN), the signature counter;
 *   signature  over authenticatorData ‖ sha256(clientDataJSON), ES256 (-7) or RS256 (-257).
 */

export type PasskeyAlg = -7 | -257;
export const PASSKEY_ALGS: readonly PasskeyAlg[] = [-7, -257];

export type PasskeyExpect = { readonly challenge: string; readonly origin: string; readonly rpId: string };

/** A new challenge (sent to the browser) and its hash (the only thing the database keeps). */
export function newPasskeyChallenge(): { readonly challenge: string; readonly hash: string } {
  const challenge = randomBytes(32).toString('base64url');
  return { challenge, hash: hashPasskeyChallenge(challenge) };
}
export const hashPasskeyChallenge = (challenge: string): string =>
  createHash('sha256').update(`nomi-operator-passkey:${challenge}`).digest('hex');

/** The rp id and origin for a public base URL (https only, or http on localhost for a local run); null if neither. */
export function passkeyParty(publicBaseUrl: string | null | undefined): { readonly rpId: string; readonly origin: string } | null {
  if (!publicBaseUrl) return null;
  try {
    const u = new URL(publicBaseUrl);
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && u.hostname === 'localhost')) return null;
    return { rpId: u.hostname, origin: u.origin };
  } catch { return null; }
}

const B64URL = /^[A-Za-z0-9_-]+$/;
const bytes = (s: unknown, max: number): Buffer | null =>
  typeof s === 'string' && s.length > 0 && s.length <= max && B64URL.test(s) ? Buffer.from(s, 'base64url') : null;
const sha256 = (b: Buffer | string): Buffer => createHash('sha256').update(b).digest();
const same = (a: Buffer, b: Buffer): boolean => a.length === b.length && timingSafeEqual(a, b);

const UP = 0x01, UV = 0x04, AT = 0x40;

type AuthData = { readonly rpIdHash: Buffer; readonly flags: number; readonly signCount: number; readonly credentialId: Buffer | null };
function parseAuthData(a: Buffer): AuthData | null {
  if (a.length < 37) return null;
  const flags = a[32]!;
  const signCount = a.readUInt32BE(33);
  let credentialId: Buffer | null = null;
  if (flags & AT) {
    if (a.length < 55) return null;
    const len = a.readUInt16BE(53);
    if (len < 16 || len > 1023 || a.length < 55 + len) return null;
    credentialId = a.subarray(55, 55 + len);
  }
  return { rpIdHash: a.subarray(0, 32), flags, signCount, credentialId };
}

/**
 * The challenge a clientDataJSON carries, as this server writes it (unpadded base64url of 32 bytes), or null. The
 * spec says base64url without padding; a platform that pads it or writes standard base64 carries the same bytes, so
 * the bytes are what is compared.
 */
export function clientChallenge(c: unknown): string | null {
  if (typeof c !== 'string' || c.length < 40 || c.length > 48 || !/^[A-Za-z0-9_+/-]+={0,2}$/.test(c)) return null;
  const b = Buffer.from(c.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'), 'base64url');
  return b.length === 32 ? b.toString('base64url') : null;
}

/** What a refused clientDataJSON looked like, for the log: its shape only, never its challenge. */
export function clientDataShape(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'string') return { field: typeof raw };
  const out: Record<string, unknown> = { length: raw.length, base64url: B64URL.test(raw) };
  try {
    const c = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Record<string, unknown>;
    const ch = c['challenge'];
    return { ...out, keys: Object.keys(c).slice(0, 12), type: c['type'], origin: typeof c['origin'] === 'string' ? (c['origin'] as string).slice(0, 200) : typeof c['origin'],
      challenge_length: typeof ch === 'string' ? ch.length : typeof ch, challenge_chars: typeof ch === 'string' ? ch.replace(/[A-Za-z0-9]/g, '').slice(0, 10) : '' };
  } catch { return { ...out, json: false }; }
}

function clientDataOk(raw: Buffer, type: string, want: PasskeyExpect): boolean {
  try {
    const c = JSON.parse(raw.toString('utf8')) as { type?: unknown; challenge?: unknown; origin?: unknown; crossOrigin?: unknown };
    return c.type === type && clientChallenge(c.challenge) === want.challenge && c.origin === want.origin && c.crossOrigin !== true;
  } catch { return false; }
}

function keyFor(spki: Buffer, alg: PasskeyAlg): KeyObject | null {
  try {
    const k = createPublicKey({ key: spki, format: 'der', type: 'spki' });
    if (alg === -7) return k.asymmetricKeyType === 'ec' && k.asymmetricKeyDetails?.namedCurve === 'prime256v1' ? k : null;
    return k.asymmetricKeyType === 'rsa' && (k.asymmetricKeyDetails?.modulusLength ?? 0) >= 2048 ? k : null;
  } catch { return null; }
}

export type NewPasskey = { readonly credentialId: string; readonly publicKey: string; readonly algorithm: PasskeyAlg; readonly signCount: number };

/** Why a registration answer was refused: a short word, safe to log and to show the operator. */
export type RegistrationRefusal = 'shape' | 'algorithm' | 'client_type' | 'challenge' | 'origin' | 'cross_origin'
  | 'auth_data' | 'rp_id' | 'not_present' | 'not_verified' | 'no_credential' | 'credential_id' | 'key';

/** The browser's answer to `navigator.credentials.create`, checked: the passkey to keep, or the first check that failed. */
export function registrationVerdict(body: Record<string, unknown>, want: PasskeyExpect):
    { readonly ok: true; readonly passkey: NewPasskey } | { readonly ok: false; readonly why: RegistrationRefusal; readonly sawOrigin?: string } {
  const no = (why: RegistrationRefusal, sawOrigin?: string) => ({ ok: false as const, why, ...(sawOrigin !== undefined ? { sawOrigin } : {}) });
  const id = bytes(body['id'], 1400);
  const client = bytes(body['clientDataJSON'], 4000);
  const auth = bytes(body['authenticatorData'], 4000);
  const spki = bytes(body['publicKey'], 2000);
  const alg = Number(body['algorithm']);
  if (!id || !client || !auth || !spki) return no('shape');
  if (!PASSKEY_ALGS.includes(alg as PasskeyAlg)) return no('algorithm');
  let c: { type?: unknown; challenge?: unknown; origin?: unknown; crossOrigin?: unknown };
  try { c = JSON.parse(client.toString('utf8')) as typeof c; } catch { return no('shape'); }
  if (c.type !== 'webauthn.create') return no('client_type');
  if (clientChallenge(c.challenge) !== want.challenge) return no('challenge');
  if (c.origin !== want.origin) return no('origin', typeof c.origin === 'string' ? c.origin.slice(0, 200) : '');
  if (c.crossOrigin === true) return no('cross_origin');
  const a = parseAuthData(auth);
  if (!a) return no('auth_data');
  if (!same(a.rpIdHash, sha256(want.rpId))) return no('rp_id');
  if (!(a.flags & UP)) return no('not_present');
  if (!(a.flags & UV)) return no('not_verified');
  if (!a.credentialId) return no('no_credential');
  if (!same(a.credentialId, id)) return no('credential_id');
  if (!keyFor(spki, alg as PasskeyAlg)) return no('key');
  return { ok: true, passkey: { credentialId: id.toString('base64url'), publicKey: spki.toString('base64url'), algorithm: alg as PasskeyAlg, signCount: a.signCount } };
}

/** The credential id a sign-in answer names (to look its key up), or null. */
export const assertionCredential = (body: Record<string, unknown>): string | null => bytes(body['id'], 1400)?.toString('base64url') ?? null;

/** The browser's answer to `navigator.credentials.get`, checked against the stored key: its counter, or null. */
export function checkAssertion(body: Record<string, unknown>, want: PasskeyExpect,
                               stored: { readonly publicKey: string; readonly algorithm: number }): { readonly signCount: number } | null {
  const client = bytes(body['clientDataJSON'], 4000);
  const auth = bytes(body['authenticatorData'], 4000);
  const sig = bytes(body['signature'], 1200);
  const spki = bytes(stored.publicKey, 2000);
  if (!client || !auth || !sig || !spki || !PASSKEY_ALGS.includes(stored.algorithm as PasskeyAlg)) return null;
  if (!clientDataOk(client, 'webauthn.get', want)) return null;
  const a = parseAuthData(auth);
  if (!a || !same(a.rpIdHash, sha256(want.rpId)) || !(a.flags & UP) || !(a.flags & UV)) return null;
  const key = keyFor(spki, stored.algorithm as PasskeyAlg);
  if (!key) return null;
  try {
    return verify('sha256', Buffer.concat([auth, sha256(client)]), key, sig) ? { signCount: a.signCount } : null;
  } catch { return null; }
}
