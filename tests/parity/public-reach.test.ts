import { describe, it, expect } from 'vitest';
import { mayConnect, publicPost, publicPush } from '../../src/net/publicFetch.js';

/**
 * An address a person gives (a push service from their browser, their accounting system's) is opened only where it is
 * public. A name is checked as it is looked up (`publicLookup`); an address written as digits is never looked up, so
 * it is refused before the request (2026-12-16, the V1 review).
 */
const PRIVATE = ['https://127.0.0.1/x', 'https://10.0.0.5/x', 'https://172.16.3.4/x', 'https://192.168.1.1/x', 'https://169.254.169.254/latest',
  'https://[::1]/x', 'https://[fd00::1]/x', 'https://[fe80::1]/x', 'https://[::ffff:10.0.0.5]/x', 'https://2130706433/x', 'https://0x7f000001/x'];

describe('a request leaves only for a public address', () => {
  it('digits that name a private address are refused, however they are written', () => {
    for (const u of PRIVATE) expect(mayConnect(new URL(u)), u).toBe(false);
    for (const u of ['https://fcm.googleapis.com/x', 'https://93.184.216.34/x', 'https://[2606:2800:220:1::1]/x']) expect(mayConnect(new URL(u)), u).toBe(true);
  });
  it('neither a push nor an accounting call is made to one', async () => {
    for (const u of PRIVATE) {
      await expect(publicPush(u, { method: 'POST', headers: {}, body: Buffer.alloc(0) }), u).rejects.toThrow('not_public');
      expect(await publicPost(u, {}, '{}'), u).toBeNull();
    }
    await expect(publicPush('http://push.example.com/x', { method: 'POST', headers: {}, body: Buffer.alloc(0) })).rejects.toThrow('not_public');
  });
});
