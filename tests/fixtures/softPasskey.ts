import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from 'node:crypto';

/**
 * A software passkey for tests (rule 195, 0288): what a browser and an authenticator would hand the server for
 * `navigator.credentials.create` and `.get`, made with Node's crypto. ES256 by default; RS256 on request.
 */
export type SoftPasskey = {
  readonly id: Buffer; readonly alg: -7 | -257;
  register(challenge: string, origin: string, rpId: string, over?: { type?: string; flags?: number; idInAuth?: Buffer }): Record<string, unknown>;
  assert(challenge: string, origin: string, rpId: string, over?: { type?: string; flags?: number; count?: number; key?: KeyObject }): Record<string, unknown>;
};

const b64 = (b: Buffer): string => b.toString('base64url');
const sha = (s: string | Buffer): Buffer => createHash('sha256').update(s).digest();
const u32 = (n: number): Buffer => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };

export function softPasskey(alg: -7 | -257 = -7): SoftPasskey {
  const pair = alg === -7 ? generateKeyPairSync('ec', { namedCurve: 'prime256v1' }) : generateKeyPairSync('rsa', { modulusLength: 2048 });
  const id = randomBytes(32);
  let count = 0;
  const client = (type: string, challenge: string, origin: string) => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  return {
    id, alg,
    register(challenge, origin, rpId, over = {}) {
      const cid = over.idInAuth ?? id;
      const len = Buffer.alloc(2); len.writeUInt16BE(cid.length);
      // The COSE key is not read by the server (it takes getPublicKey()'s SPKI): a placeholder stands in its place.
      const auth = Buffer.concat([sha(rpId), Buffer.from([over.flags ?? 0x45]), u32(0), Buffer.alloc(16), len, cid, Buffer.from([0xa0])]);
      return {
        id: b64(id), clientDataJSON: b64(client(over.type ?? 'webauthn.create', challenge, origin)), authenticatorData: b64(auth),
        publicKey: b64(pair.publicKey.export({ type: 'spki', format: 'der' }) as Buffer), algorithm: alg,
      };
    },
    assert(challenge, origin, rpId, over = {}) {
      count = over.count ?? count + 1;
      const auth = Buffer.concat([sha(rpId), Buffer.from([over.flags ?? 0x05]), u32(count)]);
      const cd = client(over.type ?? 'webauthn.get', challenge, origin);
      const sig = sign('sha256', Buffer.concat([auth, sha(cd)]), over.key ?? pair.privateKey);
      return { id: b64(id), clientDataJSON: b64(cd), authenticatorData: b64(auth), signature: b64(sig) };
    },
  };
}
