import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

/** Owner session, minimal and dependency-free. */

export type OwnerSession = {
  readonly businessId: string;
  readonly exp: number;
  /** WHO is signed in. */
  readonly person?: { readonly id: string; readonly name: string; readonly isOwner: boolean; readonly kind?: 'team' | 'lead' | 'accountant' };
  /**
   * S1 — WHICH password this session was opened with: the login's
   * `password_changed_at`, in ms, as the database wrote it. Optional for the
   * same reason `person` is — a cookie signed before this milestone, or opened
   * with an access code, has none and still verifies. A session whose stamp is
   * no longer the login's is one she ended by changing her password
   * (liveness.ts). Compared for EQUALITY, never against a clock: the process
   * and the database do not share one.
   */
  readonly pv?: number;
  /**
   * 0243 — WHICH session this is: a random id, given by `sign` to every new session. Log out writes it to
   * `ended_sessions` and the session gate refuses it from then on, so a copy of the cookie no longer opens the app
   * once its owner has signed out. Optional for the same reason as the others: a cookie signed before 0243 has none,
   * still verifies until it expires, and cannot be ended this way.
   */
  readonly sid?: string;
};

const SID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;

export function makeSessionCodec(secret: string) {
  const mac = (payload: string): string =>
    createHmac('sha256', secret).update(payload).digest('base64url');

  return {
    /** Every session signed gets its own id (0243) unless it already carries one. */
    sign(session: OwnerSession): string {
      const withId: OwnerSession = session.sid ? session : { ...session, sid: randomUUID() };
      const payload = Buffer.from(JSON.stringify(withId)).toString('base64url');
      return `${payload}.${mac(payload)}`;
    },
    /** Returns the session iff signature valid AND not expired. Constant-time. */
    verify(token: string | undefined, now: number): OwnerSession | null {
      if (!token) return null;
      const dot = token.indexOf('.');
      if (dot <= 0) return null;
      const payload = token.slice(0, dot);
      const sig = token.slice(dot + 1);
      const expected = mac(payload);
      const a = Buffer.from(sig);
      const b = Buffer.from(expected);
      if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
      try {
        const s = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as OwnerSession;
        if (typeof s.businessId !== 'string' || typeof s.exp !== 'number' || s.exp < now) return null;
        if (s.sid !== undefined && (typeof s.sid !== 'string' || !SID.test(s.sid))) return null;
        return s;
      } catch { return null; }
    },
  };
}

/** Constant-time access-code check — never a plain ===. */
export function codeMatches(input: string, actual: string): boolean {
  const a = Buffer.from(input);
  const b = Buffer.from(actual);
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

/** A path on this site, or null: where a `next=` may send the browser on to. */
export function localPath(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 2000) return null;
  if (raw[0] !== '/' || raw[1] === '/') return null;
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return null;
  return raw;
}

/** Percent-escapes decoded; text that is not properly escaped ("100%") comes back as it was, never as a thrown error. */
export function decoded(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}

/** Parse a Cookie header into a map. */
export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out[k] = decoded(v);
  }
  return out;
}
