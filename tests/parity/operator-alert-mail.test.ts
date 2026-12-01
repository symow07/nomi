import { describe, it, expect } from 'vitest';
import { operatorAlertMail, type SystemMail } from '../../src/channels/email/systemMail.js';

/** Jury fix C0 — an operator alert is never the one that reaches nobody while a dedicated sender works. */
const mailer = (from: string, ok: boolean, sent: string[]): SystemMail => ({
  from,
  async send(m) { sent.push(`${from}->${m.to}`); return ok ? { ok: true } : { ok: false, error: 'provider 400' }; },
});

describe('operatorAlertMail', () => {
  const msg = { to: 'operator@example.com', subject: 's', text: 't' };

  it('goes by the operator mailbox first, and stops there when it sends', async () => {
    const sent: string[] = [];
    const m = operatorAlertMail(mailer('box', true, sent), { name: 'Resend', mailer: mailer('resend', true, sent) })!;
    expect(await m.send(msg)).toEqual({ ok: true });
    expect(sent).toEqual(['box->operator@example.com']);
  });

  it('goes on by the dedicated sender when the operator mailbox refuses', async () => {
    const sent: string[] = [];
    const m = operatorAlertMail(mailer('box', false, sent), { name: 'Resend', mailer: mailer('resend', true, sent) })!;
    expect(await m.send(msg)).toEqual({ ok: true });
    expect(sent).toEqual(['box->operator@example.com', 'resend->operator@example.com']);
  });

  it('names both ways when neither sends', async () => {
    const m = operatorAlertMail(mailer('box', false, []), { name: 'Resend', mailer: mailer('resend', false, []) })!;
    expect(await m.send(msg)).toEqual({ ok: false, error: 'operator mailbox: provider 400 · Resend: provider 400' });
  });

  it('is the operator mailbox alone without a dedicated sender, and the sender alone without a mailbox', () => {
    const box = mailer('box', true, []); const resend = mailer('resend', true, []);
    expect(operatorAlertMail(box, null)).toBe(box);
    expect(operatorAlertMail(null, { name: 'Resend', mailer: resend })).toBe(resend);
    expect(operatorAlertMail(null, null)).toBeNull();
    // A test's one sender is both: never tried twice.
    expect(operatorAlertMail(box, { name: 'same', mailer: box })).toBe(box);
  });
});
