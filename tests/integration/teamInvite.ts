import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';

/**
 * Jury fix J2 (0257) — how a test gets a teammate signed in, the way a real one is: the owner invites them by
 * name and e-mail on Team, the invitation's link is shown once (the yf_issued cookie), the teammate opens it and
 * chooses a password, and signs in on the door with their e-mail. Until J2 the owner was shown an access code to
 * hand over; the suites that need a staff session now come through here.
 */
export type Invited = {
  readonly status: number; readonly cookie: string; readonly email: string; readonly link: string; readonly location: string;
  readonly password: string;
};

const form = { 'content-type': 'application/x-www-form-urlencoded' };

export async function inviteTeammate(
  app: FastifyInstance, ownerCookie: string, name: string,
  opts: {
    readonly email?: string; readonly accountant?: boolean; readonly password?: string;
    /** Where the app's mail lands, when it has a sender: a new browser then answers the e-mailed code (A3). */
    readonly outbox?: readonly { readonly to: string; readonly subject: string; readonly text: string }[];
  } = {},
): Promise<Invited> {
  const email = opts.email ?? `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${randomUUID().slice(0, 8)}@example.com`;
  const password = opts.password ?? `a-long-test-password-${randomUUID().slice(0, 6)}`;
  const added = await app.inject({
    method: 'POST', url: '/app/settings/people', headers: { cookie: ownerCookie, ...form },
    payload: `name=${encodeURIComponent(name)}&email=${encodeURIComponent(email)}${opts.accountant ? '&accountant=on' : ''}`,
  });
  const location = String(added.headers['location'] ?? '');
  const issued = String(added.headers['set-cookie'] ?? '').split(';')[0] ?? '';
  const page = await app.inject({ method: 'GET', url: '/app/settings/team', headers: { cookie: `${ownerCookie}; ${issued}` } });
  const link = (/id="invite-link"[^>]*value="([^"]+)"/.exec(page.body)?.[1] ?? '').replace(/&amp;/g, '&');
  const token = /[?&]t=([^&]+)/.exec(link)?.[1] ?? '';
  if (token === '') return { status: added.statusCode, cookie: '', email, link, location, password };
  await app.inject({
    method: 'POST', url: '/login/set-password', headers: form,
    payload: `t=${encodeURIComponent(token)}&password=${encodeURIComponent(password)}&repeat=${encodeURIComponent(password)}`,
  });
  const signed = await app.inject({
    method: 'POST', url: '/login', headers: form,
    payload: `email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`,
  });
  const cookieOf = (r: { headers: Record<string, unknown> }, name: string): string =>
    ([] as string[]).concat((r.headers['set-cookie'] as string | string[] | undefined) ?? []).map((c) => c.split(';')[0]!)
      .find((c) => c.startsWith(`${name}=`)) ?? '';
  let last = signed;
  if (signed.headers['location'] === '/verify' && opts.outbox) {
    const code = [...opts.outbox].reverse().find((m) => m.to === email)?.subject.match(/\d{6}/)?.[0] ?? '';
    last = await app.inject({ method: 'POST', url: '/verify', headers: { ...form, cookie: cookieOf(signed, 'yf_otp') }, payload: `code=${code}` });
  }
  return { status: last.statusCode, cookie: cookieOf(last, 'yf_session'), email, link, location, password };
}
