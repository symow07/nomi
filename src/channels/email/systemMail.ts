import { smtpDeliver, type SmtpConfig, type SmtpDeps } from './smtp.js';
import { mimeMessage, mintMessageId } from './senders.js';
import type { MailTransport } from './transport.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import { letterFromText, renderLetter, type LetterBlock } from '../../core/owner/mailLetter.js';

/**
 * A3 — mail from the INSTALLATION, not from a business.
 *
 * Until now every mail this product sent was a business's own: from her
 * address, on her verified domain, through her mailbox. A sign-in code is none
 * of those — it is sent before a business exists, to someone who may never
 * become one. It needs a sender of its own, and that sender must never be able
 * to carry a business's outreach (no consent gate, no unsubscribe header, no
 * domain check applies to it), so it is a separate, smaller thing: subject and
 * text to one address, nothing else.
 *
 * Unset, there is no system mail, and everything that would need it stays off.
 */
export type SystemMessage = {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  /** Rule 169 — the letter, drawn (`asLetters` fills it in from the text when a caller gives none). */
  readonly html?: string;
  /** Rule 169 — the reader's language, for the letter's direction and its few words. Absent: told from the text. */
  readonly locale?: Locale;
  /** Rule 169 — a letter with a shape of its own (the code, the morning tiles); absent: read from the text. */
  readonly letter?: readonly LetterBlock[];
  /** Rule 169 — the letter's heading when it is not the subject. */
  readonly heading?: string;
  /** Rule 169 — a short word opposite the seal (a business's name). */
  readonly kicker?: string;
};
export type SystemMail = {
  readonly from: string;
  send(message: SystemMessage): Promise<{ ok: true } | { ok: false; error: string }>;
};

/** Arabic or Chinese text says its own language; anything else is read as English for the letter's few words. */
function localeOfText(text: string): Locale {
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh';
  return 'en';
}

/**
 * Rule 169 — every mail Nomi sends in its own name leaves as a letter AND its text. A message that brings its own
 * `html` keeps it; any other is drawn from its words (`letterFromText`) or its own blocks. Business mail never passes
 * here: this wraps `SystemMail` only.
 */
export function asLetters(mail: SystemMail, where: { readonly sealUrl: string | null; readonly home: string | null }): SystemMail {
  return {
    from: mail.from,
    async send(message) {
      if (message.html) return mail.send(message);
      const locale = message.locale ?? localeOfText(`${message.subject}\n${message.text}`);
      const html = renderLetter({
        locale, title: message.heading ?? message.subject,
        blocks: message.letter ?? letterFromText(locale, message.text),
        sealUrl: where.sealUrl, home: where.home, kicker: message.kicker ?? null,
      });
      return mail.send({ ...message, html });
    },
  };
}

/** All five, or none. A half-set sender is no sender, and says which part is missing. */
export function systemSmtpConfigFrom(env: Record<string, string | undefined>): SmtpConfig | null {
  const host = env['SYSTEM_SMTP_HOST']?.trim() ?? '';
  const user = env['SYSTEM_SMTP_USER']?.trim() ?? '';
  const password = env['SYSTEM_SMTP_PASSWORD'] ?? '';
  const from = (env['SYSTEM_SMTP_FROM']?.trim() ?? '').toLowerCase();
  const port = Number(env['SYSTEM_SMTP_PORT'] ?? 587);
  if (!host && !user && !from && !password) return null;
  const missing: string[] = [];
  if (!host) missing.push('SYSTEM_SMTP_HOST');
  if (!user) missing.push('SYSTEM_SMTP_USER');
  if (!password) missing.push('SYSTEM_SMTP_PASSWORD');
  if (!/^[^@\s]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(from)) missing.push('SYSTEM_SMTP_FROM');
  if (!Number.isInteger(port) || port < 1 || port > 65535) missing.push('SYSTEM_SMTP_PORT');
  if (missing.length) {
    console.warn(`System mail: ${missing.join(', ')} missing or malformed. Sign-in codes stay off.`);
    return null;
  }
  return { host, port, user, password, from };
}

export function systemMailer(config: SmtpConfig, deps: { readonly smtp?: SmtpDeps; readonly now?: () => Date } = {}): SystemMail {
  return {
    from: config.from,
    async send(message) {
      // No tag: that is a business's bounce-tracking token, and this is not a business's mail.
      const data = mimeMessage({
        to: message.to, subject: message.subject, text: message.text, ...(message.html ? { html: message.html } : {}),
        from: config.from, tag: null, headers: { 'Auto-Submitted': 'auto-generated' } },
        mintMessageId(config.from), (deps.now ?? (() => new Date()))());
      const sent = await smtpDeliver(config, { to: message.to, data }, deps.smtp);
      return sent.ok ? { ok: true } : { ok: false, error: sent.error };
    },
  };
}

/**
 * The same mail over HTTPS, through the operator's connected mailbox.
 *
 * WHY THIS EXISTS: the first host this ran on (Railway, Hobby plan) blocks
 * every outgoing SMTP port, so the sender above could never reach Google and
 * every sign-up answered "we could not send the e-mail". The Gmail and Graph
 * APIs are HTTPS and are not blocked anywhere.
 *
 * `transport` is a thunk because production builds the mailbox transport later
 * than this mailer, and a send only ever happens at request time.
 */
export function mailboxSystemMailer(from: string, transport: () => MailTransport): SystemMail {
  return {
    from,
    async send(message) {
      const sent = await transport().send({
        to: message.to, subject: message.subject, text: message.text, ...(message.html ? { html: message.html } : {}),
        headers: { 'Auto-Submitted': 'auto-generated' }, tag: null,
      });
      return sent.ok ? { ok: true } : { ok: false, error: sent.error };
    },
  };
}

/**
 * Try each way in order and stop at the first that sends. When none does, the
 * error names every way and why it failed — a fixed phrase or a status code,
 * never an address or a secret — so one log line says what to fix.
 */
export function firstThatSends(ways: readonly { readonly name: string; readonly mailer: SystemMail }[]): SystemMail {
  return {
    from: ways[0]!.mailer.from,
    async send(message) {
      const why: string[] = [];
      for (const w of ways) {
        const r = await w.mailer.send(message).catch(() => ({ ok: false as const, error: 'unreachable' }));
        if (r.ok) return r;
        why.push(`${w.name}: ${r.error}`);
      }
      return { ok: false, error: why.join(' · ') };
    },
  };
}

/**
 * Jury fix C0 (2026-12-01) — the operator's alerts (app errors, a deploy nobody saw, a model provider refusing) go
 * by the operator's own mailbox first, as decision 36 wants. When that mailbox cannot send (production, 2026-12-01:
 * the Gmail API answered 400 on every alert for hours while SMTP is blocked by the host), they go on by the dedicated
 * sender that already carries the owners' alerts, so an alert about the installation is never the one that reaches
 * nobody. Without a dedicated sender this is the operator's mailbox alone, as before.
 */
export function operatorAlertMail(operatorMailbox: SystemMail | null, dedicated: { readonly name: string; readonly mailer: SystemMail } | null): SystemMail | null {
  if (!operatorMailbox) return dedicated?.mailer ?? null;
  if (!dedicated || dedicated.mailer === operatorMailbox) return operatorMailbox;
  return firstThatSends([{ name: 'operator mailbox', mailer: operatorMailbox }, dedicated]);
}
