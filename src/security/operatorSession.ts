import { createHash, randomBytes, randomInt } from 'node:crypto';

/**
 * Rule 195 — the operator console's secrets: a session token (only its hash reaches the database) and the six-digit
 * code mailed before a session opens (hashed with the installation's secret).
 */

/** A new console session: the token goes in the cookie, only its hash to the database. */
export function newOperatorToken(): { readonly token: string; readonly hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashOperatorToken(token) };
}
export const hashOperatorToken = (token: string): string => createHash('sha256').update(`nomi-operator-session:${token}`).digest('hex');

/** The six-digit code mailed before a session opens, and its hash (keyed by the installation's secret). */
export const newOperatorCode = (): string => String(randomInt(0, 1_000_000)).padStart(6, '0');
export const hashOperatorCode = (secret: string, code: string): string =>
  createHash('sha256').update(`nomi-operator-code:${secret}:${code.replace(/\s+/g, '')}`).digest('hex');
export const looksLikeCode = (s: string): boolean => /^\d{6}$/.test(s.replace(/\s+/g, ''));

