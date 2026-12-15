import { describe, it, expect } from 'vitest';
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registrationVerdict, clientChallenge, clientDataShape, checkAssertion, passkeyParty, newPasskeyChallenge, hashPasskeyChallenge } from '../../src/security/passkey.js';
import { softPasskey } from '../fixtures/softPasskey.js';

/**
 * Rule 195 (0288) — the passkey checks, by hand: what a registration and a sign-in must prove before the database is
 * asked to keep a key or open a session.
 */
/** The kept passkey, or null when refused. */
const checkRegistration = (body: Record<string, unknown>, w: typeof want) => { const v = registrationVerdict(body, w); return v.ok ? v.passkey : null; };
const want = { challenge: newPasskeyChallenge().challenge, origin: 'https://app.nomi.test', rpId: 'app.nomi.test' };

describe('Rule 195 · a passkey opens the operator console', () => {
  it('the rp is the public https address (or localhost); anything else has no passkeys', () => {
    expect(passkeyParty('https://app.nomidoes.com')).toEqual({ rpId: 'app.nomidoes.com', origin: 'https://app.nomidoes.com' });
    expect(passkeyParty('http://localhost:8080')).toEqual({ rpId: 'localhost', origin: 'http://localhost:8080' });
    expect(passkeyParty('http://app.nomidoes.com')).toBeNull();
    expect(passkeyParty(null)).toBeNull();
    const c = newPasskeyChallenge();
    expect(c.hash).toBe(hashPasskeyChallenge(c.challenge));
    expect(c.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  for (const alg of [-7, -257] as const) {
    it(`registers and signs in with ${alg === -7 ? 'ES256' : 'RS256'}`, () => {
      const pk = softPasskey(alg);
      const kept = checkRegistration(pk.register(want.challenge, want.origin, want.rpId), want);
      expect(kept).toMatchObject({ credentialId: pk.id.toString('base64url'), algorithm: alg, signCount: 0 });
      const ok = checkAssertion(pk.assert(want.challenge, want.origin, want.rpId), want, kept!);
      expect(ok).toEqual({ signCount: 1 });
    });
  }

  it('a registration is refused for another challenge, origin, rp, type, a missing gesture or a mismatched id', () => {
    const pk = softPasskey();
    const reg = (o: Partial<typeof want>, over = {}) => checkRegistration(pk.register(o.challenge ?? want.challenge, o.origin ?? want.origin, o.rpId ?? want.rpId, over), want);
    expect(reg({ challenge: newPasskeyChallenge().challenge })).toBeNull();
    expect(reg({ origin: 'https://evil.example' })).toBeNull();
    expect(reg({ rpId: 'evil.example' })).toBeNull();
    expect(reg({}, { type: 'webauthn.get' })).toBeNull();
    expect(reg({}, { flags: 0x41 })).toBeNull(); // present, not verified
    expect(reg({}, { flags: 0x05 })).toBeNull(); // no credential data
    expect(reg({}, { idInAuth: Buffer.alloc(32, 7) })).toBeNull();
    const weak = generateKeyPairSync('ec', { namedCurve: 'secp384r1' }).publicKey.export({ type: 'spki', format: 'der' }) as Buffer;
    expect(checkRegistration({ ...pk.register(want.challenge, want.origin, want.rpId), publicKey: weak.toString('base64url') }, want)).toBeNull();
  });

  it('a refused registration names the first check that failed (logged, and shown to the operator)', () => {
    const pk = softPasskey();
    const why = (o: Partial<typeof want>, over = {}) => {
      const v = registrationVerdict(pk.register(o.challenge ?? want.challenge, o.origin ?? want.origin, o.rpId ?? want.rpId, over), want);
      return v.ok ? 'ok' : v.why;
    };
    expect(why({})).toBe('ok');
    expect(why({ challenge: newPasskeyChallenge().challenge })).toBe('challenge');
    expect(why({ rpId: 'evil.example' })).toBe('rp_id');
    expect(why({}, { type: 'webauthn.get' })).toBe('client_type');
    expect(why({}, { flags: 0x41 })).toBe('not_verified');
    expect(why({}, { flags: 0x05 })).toBe('no_credential');
    expect(why({}, { idInAuth: Buffer.alloc(32, 7) })).toBe('credential_id');
    const o = registrationVerdict(pk.register(want.challenge, 'https://evil.example', want.rpId), want);
    expect(o).toEqual({ ok: false, why: 'origin', sawOrigin: 'https://evil.example' });
    expect(registrationVerdict({ ...pk.register(want.challenge, want.origin, want.rpId), algorithm: -8 }, want)).toEqual({ ok: false, why: 'algorithm' });
    expect(registrationVerdict({ ...pk.register(want.challenge, want.origin, want.rpId), publicKey: '' }, want)).toEqual({ ok: false, why: 'shape' });
  });

  it('a challenge carries the same bytes padded or in standard base64; anything else is no challenge', () => {
    const bytes = Buffer.alloc(32, 0xfb);
    const url = bytes.toString('base64url');
    expect(clientChallenge(url)).toBe(url);
    expect(clientChallenge(bytes.toString('base64'))).toBe(url);
    expect(clientChallenge(`${url}=`)).toBe(url);
    expect(clientChallenge(Buffer.alloc(31).toString('base64url'))).toBeNull();
    expect(clientChallenge(`${url}!`)).toBeNull();
    expect(clientChallenge(42)).toBeNull();
    const pk = softPasskey();
    const shape = clientDataShape(pk.register(url, want.origin, want.rpId)['clientDataJSON']);
    expect(shape).toMatchObject({ type: 'webauthn.create', origin: want.origin, challenge_length: 43 });
    expect(JSON.stringify(shape)).not.toContain(url);
    expect(clientDataShape(undefined)).toEqual({ field: 'undefined' });
  });

  it('every passkey route reads its JSON with jsonBody: in production the ingress app keeps JSON bodies as raw text', () => {
    const routes = readFileSync(new URL('../../src/api/web/routesOperator.ts', import.meta.url), 'utf8');
    const ingress = readFileSync(new URL('../../src/api/ingress.ts', import.meta.url), 'utf8');
    expect(ingress).toMatch(/addContentTypeParser\('application\/json', \{ parseAs: 'string' \}/);
    const open = routes.slice(routes.indexOf('`${OPERATOR_BASE}/passkey/open`'), routes.indexOf('`${OPERATOR_BASE}/passkey/open`') + 600);
    expect(open).toContain('jsonBody(req)');
    expect(open).not.toContain('form(req)');
    expect(routes).toContain('jsonBody(req), reply, req)'); // consoleJson: /operator/passkeys/start and /add
    expect(routes).toMatch(/typeof b === 'string'\) \{ try \{ const o: unknown = JSON\.parse\(b\)/);
  });

  it('a sign-in is refused for another key, challenge, origin, rp, type or without user verification', () => {
    const pk = softPasskey();
    const kept = checkRegistration(pk.register(want.challenge, want.origin, want.rpId), want)!;
    const other = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey;
    expect(checkAssertion(pk.assert(want.challenge, want.origin, want.rpId, { key: other }), want, kept)).toBeNull();
    expect(checkAssertion(pk.assert(newPasskeyChallenge().challenge, want.origin, want.rpId), want, kept)).toBeNull();
    expect(checkAssertion(pk.assert(want.challenge, 'https://evil.example', want.rpId), want, kept)).toBeNull();
    expect(checkAssertion(pk.assert(want.challenge, want.origin, 'evil.example'), want, kept)).toBeNull();
    expect(checkAssertion(pk.assert(want.challenge, want.origin, want.rpId, { type: 'webauthn.create' }), want, kept)).toBeNull();
    expect(checkAssertion(pk.assert(want.challenge, want.origin, want.rpId, { flags: 0x01 }), want, kept)).toBeNull();
    expect(checkAssertion({ ...pk.assert(want.challenge, want.origin, want.rpId), signature: '' }, want, kept)).toBeNull();
  });
});
