/** Commands accepted from owner replies. Keep these aliases compatible with existing messages. */

export type OwnerCommand =
  | { readonly kind: 'approve' }
  | { readonly kind: 'edit'; readonly text: string }
  | { readonly kind: 'skip' }
  | { readonly kind: 'revoke' }               // 收回 — instant demotion
  | { readonly kind: 'unknown'; readonly raw: string };

export function parseOwnerReply(raw: string): OwnerCommand {
  const t = raw.trim();
  if (/^(发送|发|好|ok|OK|✅|同意)$/.test(t)) return { kind: 'approve' };
  if (/^(不回|跳过|算了|忽略)$/.test(t)) return { kind: 'skip' };
  if (/^(收回|停|全部收回|暂停)$/.test(t)) return { kind: 'revoke' };
  const edit = t.match(/^改[:：\s]*([\s\S]+)$/);
  if (edit?.[1]) return { kind: 'edit', text: edit[1].trim() };
  // Any other substantive text on a pending draft = an edit (the owner just
  // typed what he wants said — don't make him learn syntax).
  if (t.length >= 4) return { kind: 'edit', text: t };
  return { kind: 'unknown', raw: t };
}
