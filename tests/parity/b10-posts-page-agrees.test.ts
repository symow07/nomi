import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseMetaMessaging } from '../../src/channels/meta/messaging.js';
import { messages } from '../../src/core/owner/i18n/messages.js';

/**
 * Jury fix B10 (STRAT-20) — the Channels page and rule 78 say the same true thing about what arrives on Instagram and
 * Messenger. The jury read an older page ("a shared post or a mention in a story comes to you"), which contradicted
 * rule 78 (a shared post or a story reply whose caption names one of the shop's products is answered); S4 (#523)
 * rewrote the page. This pins both halves to the code, so neither can drift again:
 *   · words are answered (a worded story reply too: it is a written message);
 *   · a shared post or a story reply with no words carries the media's id, so the shop's caption can be read and
 *     matched (rule 78);
 *   · a photo (a screenshot is a photo), a voice clip or any other attachment is not answered there: it reaches the
 *     owner, named. The photo reader (M4.5) serves WhatsApp, where the photo itself can be fetched.
 */
const envelope = (message: Record<string, unknown>) => ({
  object: 'instagram',
  entry: [{ time: 1, messaging: [{ sender: { id: 'C1' }, recipient: { id: 'P1' }, timestamp: 1, message: { mid: `m-${Math.random()}`, ...message } }] }],
});
const one = (message: Record<string, unknown>) => {
  const e = parseMetaMessaging('instagram', envelope(message))[0] as { messageType: string; received: string; postId?: string | null };
  return { type: e.messageType, received: e.received, postId: e.postId ?? null };
};

describe('B10 · what arrives on Instagram, as the page and rule 78 say it', () => {
  it('words are answered, a worded story reply too', () => {
    expect(one({ text: 'price?' }).type).toBe('text');
    expect(one({ text: 'price?', reply_to: { story: { id: '1789', url: 'https://x/s' } } })).toMatchObject({ type: 'text', postId: '1789' });
  });
  it('a shared post or a story reply with no words carries its media id, for the caption match', () => {
    expect(one({ attachments: [{ type: 'share', payload: { url: 'https://x/p', ig_post_media_id: '42' } }] })).toMatchObject({ received: 'share', postId: '42' });
    expect(one({ reply_to: { story: { id: '77', url: 'https://x/s' } } })).toMatchObject({ received: 'story_reply', postId: '77' });
  });
  it('a photo (a screenshot), a voice clip off Meta\'s own hosts: not answered there, they reach the owner named', () => {
    expect(one({ attachments: [{ type: 'image', payload: { url: 'https://x/i.jpg' } }] })).toMatchObject({ type: 'unsupported', received: 'image', postId: null });
    expect(one({ attachments: [{ type: 'audio', payload: { url: 'https://x/a.mp4' } }] })).toMatchObject({ type: 'unsupported', received: 'audio' });
  });
  it('RULE 167 · one photo or one voice clip at Meta\'s own address is seen and heard there, as on WhatsApp', () => {
    expect(one({ attachments: [{ type: 'image', payload: { url: 'https://scontent.xx.fbcdn.net/i.jpg' } }] })).toMatchObject({ type: 'image', received: 'image', postId: null });
    expect(one({ attachments: [{ type: 'audio', payload: { url: 'https://lookaside.fbsbx.com/ig_messaging_cdn/?asset_id=1' } }] })).toMatchObject({ type: 'audio', received: 'audio' });
  });
  it('the page says exactly that, and rule 78 says the photo half too', () => {
    const en = messages.en['meta.rules.media'];
    expect(en).toContain('answers written messages');
    expect(en).toContain('whose caption names one of your products');
    expect(en).toContain('answers written messages, photos and voice clips');
    expect(en).toContain('Any other post comes to you');
    expect(en).not.toMatch(/a shared post or a mention in a story comes to you/i);
    const rules = readFileSync('docs/team/rules/assistant.md', 'utf8');
    const from = rules.indexOf('\n78. ');
    const next = rules.slice(from + 1).search(/\n\d+\. \*\*|\n## /);
    expect(from).toBeGreaterThan(-1);
    const r78 = rules.slice(from, from + 1 + next);
    expect(r78).toContain('A photo or a voice clip on Instagram or Messenger');
    expect(r78).toContain('since rule 167');
  });
});
