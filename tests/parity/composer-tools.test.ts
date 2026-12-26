import { describe, it, expect } from 'vitest';
import { type OutboundStore, type OutboundWorkRow } from '../../src/outbound/worker.js';
import { driveConversationOutbound } from '../fixtures/drive-outbound.js';
import type { ChannelAdapter, SendResult } from '../../src/channels/contract.js';
import { webmOpusToOgg, isWebm, opusPacketSamples } from '../../src/core/media/oggOpus.js';
import { replyFileType, replyFileName, replyFilePath, replyFileUrl, sentFile } from '../../src/db/replyFiles.js';
import { replyFileKind, channelCarries, typeCarried, voiceTypeCarried, VOICE_FORMATS } from '../../src/core/media/replyKinds.js';
import { replyTools, replyToolForms, askTools } from '../../src/api/web/composer.js';
import { COMPOSER_SCRIPT } from '../../src/api/web/composerScript.js';
import { COMPOSER_CSS } from '../../src/api/web/composerStyle.js';
import { readFileSync } from 'node:fs';

/**
 * 0247 — THE TOOLS OF THE REPLY BOX AND OF COPILOT'S BOX (the owner, 2026-12-01): "they should be functional so
 * people can add attachment and emojies … and also recording a voice message."
 *
 * What is on trial: a tool is drawn only where it works; what a file is comes from its own bytes; Chrome's recording
 * becomes the file WhatsApp takes without a sound changed; and a voice message leaves as audio from Nomi's own
 * address or not at all — never as an empty line of text.
 */

// ── A WebM file as a recorder writes it: one Opus track, two packets. ──
const u = (...b: number[]) => Uint8Array.from(b);
const cat = (...parts: Uint8Array[]) => { const o = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { o.set(p, at); at += p.length; } return o; };
const el = (id: number[], body: Uint8Array) => cat(u(...id), u(0x80 | body.length), body);       // bodies here are under 127 bytes
const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const OPUS_HEAD = cat(ascii('OpusHead'), u(1, 1, 0, 0, 0x80, 0xbb, 0, 0, 0, 0, 0));
const packet = (fill: number) => u(0x78, fill, fill, fill);                                      // config 15 (20 ms), one frame
const block = (track: number, p: Uint8Array) => el([0xa3], cat(u(0x80 | track, 0, 0, 0x80), p));
const webm = (codec: string) => cat(
  u(0x1a, 0x45, 0xdf, 0xa3, 0x80),                                                               // EBML header, empty
  u(0x18, 0x53, 0x80, 0x67, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff),                     // Segment, size unknown (written live)
  el([0x16, 0x54, 0xae, 0x6b], el([0xae], cat(el([0xd7], u(1)), el([0x86], ascii(codec)), el([0x63, 0xa2], OPUS_HEAD)))),
  u(0x1f, 0x43, 0xb6, 0x75, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff),                     // Cluster, size unknown
  block(1, packet(1)), block(2, packet(9)), block(1, packet(2)),
);

describe('0247 · Chrome’s recording becomes the file WhatsApp takes', () => {
  it('the same Opus packets, in Ogg pages: head, tags, then one page per packet with the running sample count', () => {
    const ogg = webmOpusToOgg(webm('A_OPUS'))!;
    expect(ogg).not.toBeNull();
    const text = String.fromCharCode(...ogg);
    expect(text.startsWith('OggS')).toBe(true);
    expect(text.split('OggS').length - 1).toBe(4);                 // head, tags, two packets (the other track's is left out)
    expect(text).toContain('OpusHead');
    expect(text).toContain('OpusTags');
    expect(replyFileType(ogg)).toBe('audio/ogg');
    // The last page: end of stream, and 2 × 960 samples so far.
    const last = text.lastIndexOf('OggS');
    expect(ogg[last + 5]).toBe(0x04);
    expect(new DataView(ogg.buffer).getUint32(last + 6, true)).toBe(1920);
    expect(Array.from(ogg.subarray(ogg.length - 4))).toEqual([0x78, 2, 2, 2]);
  });
  it('anything that is not one Opus track in WebM is null — never a guess', () => {
    expect(webmOpusToOgg(webm('A_VORBIS'))).toBeNull();
    expect(webmOpusToOgg(ascii('not a recording'))).toBeNull();
    expect(webmOpusToOgg(u(0x1a, 0x45, 0xdf, 0xa3))).toBeNull();
    expect(isWebm(webm('A_OPUS'))).toBe(true);
    expect(opusPacketSamples(u(0x78))).toBe(960);
    expect(opusPacketSamples(u())).toBe(0);
  });
});

describe('0247 · a file is what its own bytes say', () => {
  const PNG = cat(u(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), ascii('ihdr'));
  it('a picture, a PDF, Ogg and MP4 sound — and nothing else', () => {
    expect(replyFileType(PNG)).toBe('image/png');
    expect(replyFileType(ascii('%PDF-1.7 …'))).toBe('application/pdf');
    expect(replyFileType(ascii('OggS....'))).toBe('audio/ogg');
    expect(replyFileType(cat(u(0, 0, 0, 0x1c), ascii('ftypM4A ....')))).toBe('audio/mp4');
    expect(replyFileType(ascii('GIF89a....'))).toBe('image/gif');
    for (const no of ['MZ\u0090\u0000', '<html>', 'PK\u0003\u0004']) expect(replyFileType(ascii(no)), no).toBeNull();
    expect(replyFileKind('image/png')).toBe('image');
    expect(replyFileKind('application/pdf')).toBe('document');
    expect(replyFileKind('audio/ogg')).toBe('audio');
  });
  it('the name the customer sees is plain, and ends in what the bytes are', () => {
    expect(replyFileName('Price list (2026).docx', 'application/pdf')).toBe('Price-list-2026.pdf');
    expect(replyFileName('../../etc/passwd', 'application/pdf')).toBe('etc-passwd.pdf');
    expect(replyFileName('', 'image/png')).toBe('file.png');
    expect(replyFileName('anything.webm', 'audio/ogg')).toBe('voice-message.ogg');
    expect(replyFileName('قائمة.pdf', 'application/pdf')).toBe('file.pdf');
  });
  it('a picture’s address ends at its token; a file’s carries its name; no public address, no address', () => {
    const token = 't'.repeat(43);
    expect(replyFilePath(token, 'image', 'a.png')).toBe(`/media/${token}`);
    expect(replyFilePath(token, 'document', 'a.pdf')).toBe(`/media/${token}/a.pdf`);
    expect(replyFileUrl('https://nomi.test/', `/media/${token}`)).toBe(`https://nomi.test/media/${token}`);
    expect(replyFileUrl(null, `/media/${token}`)).toBeNull();
    expect(sentFile(`https://nomi.test/media/${token}/voice-message.ogg`)).toEqual({ path: `/media/${token}/voice-message.ogg`, name: 'voice-message.ogg', audio: true });
    expect(sentFile(`https://nomi.test/media/${token}/a.pdf`)?.audio).toBe(false);
    expect(sentFile(`https://nomi.test/media/${token}`)).toBeNull();
    expect(sentFile('https://nomi.test/media/short/a.pdf')).toBeNull();
  });
  it('each channel carries what its adapter offers', () => {
    expect(channelCarries('whatsapp', 'document')).toBe(true);
    expect(channelCarries('instagram', 'document')).toBe(false);
    expect(channelCarries('instagram', 'image')).toBe(true);
    for (const none of ['webchat', 'email', 'tiktok', null]) for (const kind of ['image', 'document', 'audio'] as const) expect(channelCarries(none, kind)).toBe(false);
    expect(typeCarried('instagram', 'image/gif')).toBe(true);
    expect(typeCarried('whatsapp', 'image/gif')).toBe(false);
    expect(typeCarried('telegram', 'image/gif')).toBe(false);
    expect(typeCarried('whatsapp', 'image/png')).toBe(true);
    expect(voiceTypeCarried('whatsapp', 'audio/ogg')).toBe(true);
    expect(voiceTypeCarried('instagram', 'audio/ogg')).toBe(false);
    expect(voiceTypeCarried('messenger', 'audio/mp4')).toBe(true);
    expect(VOICE_FORMATS['whatsapp']!.record).toContain('audio/webm;codecs=opus');
    expect(VOICE_FORMATS['instagram']!.record).toEqual(['audio/mp4;codecs=mp4a.40.2']);
  });
});

describe('0247 · a tool is drawn only where it works', () => {
  const at = (channel: string | null) => ({ conversationId: 'de300000-0000-4000-8000-00000000e21e', channel, channelName: channel ?? '' });
  it('WhatsApp: a picture or a PDF, the emoji, the microphone; each posts by a form of its own, outside the reply form', () => {
    const { tools, trays } = replyTools('en', at('whatsapp'));
    expect(tools).toContain('accept="image/jpeg,image/png,image/webp,application/pdf"');
    expect(tools).toContain('form="tk-attach"');
    expect(tools).toContain('data-tk-emoji');
    expect(tools).toContain('data-tk-voice');
    expect(tools).toContain('audio/webm;codecs=opus');
    expect(trays).toContain('form="tk-attach"');
    const forms = replyToolForms(at('whatsapp'));
    expect(forms).toContain('action="/app/inbox/de300000-0000-4000-8000-00000000e21e/attach"');
    expect(forms).toContain('action="/app/inbox/de300000-0000-4000-8000-00000000e21e/voice"');
    expect(forms.match(/enctype="multipart\/form-data"/g)).toHaveLength(2);
  });
  it('Instagram takes no PDF; the web chat, e-mail and TikTok get the emoji and nothing that would refuse', () => {
    expect(replyTools('en', at('instagram')).tools).toContain('accept="image/jpeg,image/png,image/webp,image/gif"');
    expect(replyTools('en', at('messenger')).tools).toContain('accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"');
    for (const channel of ['webchat', 'email', 'tiktok']) {
      const { tools, trays } = replyTools('en', at(channel));
      expect(tools, channel).toContain('data-tk-emoji');
      expect(tools, channel).not.toContain('tk-file');
      expect(tools, channel).not.toContain('data-tk-voice');
      expect(trays, channel).not.toContain('tk-tray');
    }
  });
  it('every button says what it is, and none of them submits the reply', () => {
    const { tools, trays } = replyTools('en', at('whatsapp'));
    const all = tools + trays + askTools('en', false);
    for (const b of all.match(/<button[^>]*>/g) ?? []) expect(b, b).toMatch(/type="(button|submit)"/);
    for (const b of (tools + askTools('en', false)).match(/<button[^>]*>/g) ?? []) expect(b, b).toContain('type="button"');
    for (const b of all.match(/<button[^>]*class="tk-btn[^>]*>/g) ?? []) expect(b, b).toMatch(/title="[^"]+"/);
  });
  it('Copilot’s box: the emoji and the browser’s own dictation — no file, no recording sent anywhere', () => {
    const ask = askTools('en', false);
    expect(ask).toContain('data-tk-emoji');
    expect(ask).toContain('data-tk-dictate');
    expect(ask).not.toContain('type="file"');
    expect(ask).not.toContain('data-tk-voice');
    expect(askTools('en', true)).toBe('');          // a box that cannot ask offers nothing to add
  });
  it('the owner, 2026-12-01: a dictation the browser cannot do says so; the marks are centred; a notice leaves by itself or on its X', () => {
    // A browser can have the interface and no service behind it: any error but silence and a stop is said in words.
    expect(askTools('en')).toContain('data-unavailable="Dictation is not available in this browser. You can type instead."');
    expect(COMPOSER_SCRIPT).toContain("else if (e.error !== 'no-speech' && e.error !== 'aborted') say(btn, btn.getAttribute('data-unavailable'));");
    expect(COMPOSER_CSS).toContain('.tk-ask { position:absolute; inset-block:0;');
    expect(COMPOSER_CSS).toContain('.owner-shell .tk-ask > .tk-btn, .owner-shell .tk-ask > .tk-pop { align-self:center; }');
    expect(COMPOSER_SCRIPT).toContain("var wait = n.querySelector('[role=alert], .refused') ? 10000 : 5000");
    expect(COMPOSER_SCRIPT).toContain("if (x) { leave(x.closest('[data-toast]')); return; }");
    // Out of the page's flow, so nothing under it moves when it goes; the X is drawn only where the script can take it away.
    expect(COMPOSER_CSS).toMatch(/\.conv-toasts \{ position:relative; z-index:6; block-size:0; \}/);
    expect(COMPOSER_CSS).toContain('.tk-on .toast-x { display:inline-flex; }');
    // Wherever the page itself scrolls (conversationStyle.ts scrolls the thread inside only from 1100 by 640), the notice holds to the screen.
    expect(COMPOSER_CSS).toMatch(/@media \(max-width:1099px\), \(max-height:639px\) \{ [^}]*\.conv-toasts \{ position:fixed;/);
  });

  it('the script reaches no other host and keeps nothing in the browser', () => {
    expect(COMPOSER_SCRIPT).not.toMatch(/https?:\/\//);
    expect(COMPOSER_SCRIPT).not.toMatch(/\bfetch\(|XMLHttpRequest|localStorage|document\.cookie/);
    // The one thing kept, for the tab's life only: that a standing notice was seen, by the notice's own name (no id, no words).
    expect(COMPOSER_SCRIPT.match(/sessionStorage\.[a-zA-Z]+\([^)]*/g)).toEqual(["sessionStorage.getItem('toast:' + key", "sessionStorage.setItem('toast:' + key, '1'"]);
  });
});

// ── The worker: a voice message leaves as audio from Nomi's own address, or not at all. ──
const NOW = new Date('2026-12-01T10:00:00Z');
const VOICE = `https://nomi.test/media/${'v'.repeat(43)}/voice-message.ogg`;
type Sent = { kind: 'text' | 'audio'; to: string; what: string };
function adapter(audio: boolean): ChannelAdapter & { sent: Sent[] } {
  const sent: Sent[] = [];
  const ok = (): SendResult => ({ ok: true, providerMessageId: `wamid.${sent.length}` });
  const base = {
    kind: 'whatsapp' as const, provider: 'test', sent, verifyWebhook: () => true, parseWebhook: () => [],
    sendText: async (to: string, body: string) => { sent.push({ kind: 'text', to, what: body }); return ok(); },
  };
  return audio ? { ...base, sendAudio: async (to: string, a: { url: string }) => { sent.push({ kind: 'audio', to, what: a.url }); return ok(); } } : base;
}
function store(row: Partial<OutboundWorkRow>): OutboundStore & { refusals: string[] } {
  const refusals: string[] = [];
  const full: OutboundWorkRow = {
    id: 'o1', seq: 1, status: 'queued', requiresOrder: true, attempts: 0, sentAt: null,
    to: '971500001111', body: '', origin: 'owner', sendingSince: null, ...row,
  };
  return {
    refusals,
    load: async () => ({
      rows: [full],
      ctx: {
        assignedTo: 'owner', paused: false, lastInboundAt: new Date(NOW.getTime() - 60_000), template: 'none', silenced: false, stopped: false, frozen: false,
        pilotMode: true, recipientAllowed: true, dailyCeilingReached: false, activated: true,
      },
    }),
    transition: async () => {}, recordProviderId: async () => {}, scheduleRetry: async () => {}, deadLetter: async () => {},
    recordRefusal: async (_id, _to, reason) => { refusals.push(reason); },
  };
}
const drive = (s: OutboundStore, a: ChannelAdapter, mediaOrigin: string | null = 'https://nomi.test') =>
  driveConversationOutbound({ store: s, adapter: a, now: () => NOW, mediaOrigin }, 'c1');

describe('0247 · a voice message on the one send path', () => {
  it('goes as audio, at the address Nomi serves', async () => {
    const a = adapter(true);
    const effects = await drive(store({ kind: 'audio', mediaUrl: VOICE }), a);
    expect(effects).toContainEqual(expect.objectContaining({ kind: 'sent' }));
    expect(a.sent).toEqual([{ kind: 'audio', to: '971500001111', what: VOICE }]);
  });
  it('an adapter that carries no audio refuses it — never an empty line of text', async () => {
    const a = adapter(false);
    const s = store({ kind: 'audio', mediaUrl: VOICE });
    const effects = await drive(s, a);
    expect(a.sent).toEqual([]);
    expect(effects).toContainEqual({ kind: 'canceled', id: 'o1', reason: 'media_unsupported' });
    expect(s.refusals).toEqual(['media_unsupported']);
  });
  it('from any other host, or with no public address set, it is refused', async () => {
    for (const [url, origin] of [['https://elsewhere.test/voice.ogg', 'https://nomi.test'], [VOICE, null], [null, 'https://nomi.test']] as const) {
      const a = adapter(true);
      const s = store({ kind: 'audio', mediaUrl: url });
      await drive(s, a, origin);
      expect(a.sent, String(url)).toEqual([]);
      expect(s.refusals).toEqual(['media_unsupported']);
    }
  });
});

describe('rule 109 · the reply area is one box, and what left is one soft colour (the owner, 2026-12-01)', () => {
  const page = readFileSync(new URL('../../src/api/web/inbox.ts', import.meta.url), 'utf8');
  const held = page.slice(page.indexOf('class="card takeover owner calm"'));
  const menu = held.slice(held.indexOf('class="tk-pop reply-more"'), held.indexOf('</div></div>', held.indexOf('class="tk-pop reply-more"')));

  it('everything that is not typing a reply waits in the box’s own menu', () => {
    expect(held.indexOf('class="tk-pop reply-more"')).toBeGreaterThan(0);
    for (const part of ['${last}', '${takeFromColleague}', '${handToForm}', 'photoForm(d, locale)', 'productCardForm(d, locale)', 'href="/app/replies"']) {
      expect(menu, part).toContain(part);
    }
    // Rule 155 — handing back is in sight under the box, and the menu does not repeat it.
    expect(menu).not.toContain('/resume"');
    expect(held).toContain('<button class="btn reply-resume" type="submit" formaction="/app/inbox/${cid}/resume" formnovalidate>');
    // a button that opens, never one that submits; and a name a screen reader says
    expect(menu).toMatch(/<button type="button" class="tk-btn rm-open" data-tk-open aria-expanded="false"[^>]*><span class="sr">/);
  });

  it('with no script the menu’s parts are drawn under the box, and its button is not', () => {
    expect(COMPOSER_CSS).toMatch(/html:not\(\.tk-on\) \.reply-more > \.rm-open \{ display:none; \}/);
    expect(COMPOSER_CSS).toMatch(/html:not\(\.tk-on\) \.reply-more > \.rm-menu \{ display:grid; position:static;/);
  });

  it('a sent picture has no frame; a file and a voice message are sand with ink words', () => {
    expect(COMPOSER_CSS).toMatch(/\.msg\.outbound \.bubble\.sent-photo \{[^}]*background:none;[^}]*color:var\(--color-ink\);/);
    expect(COMPOSER_CSS).toMatch(/\.msg\.outbound \.bubble\.sent-file \{[^}]*background:var\(--color-sand\);/);
    expect(COMPOSER_CSS).toMatch(/audio::-webkit-media-controls-panel \{ background:var\(--color-sand\); \}/);
    expect(page).toContain('class="bubble sent-photo sent-file sent-voice"');
    expect(page).toContain('class="bubble sent-photo sent-file"');
  });

  it('the marks stand close on a desk, and keep a finger’s size on a phone', () => {
    expect(COMPOSER_CSS).toMatch(/\.tk \{ display:flex; align-items:center; gap:0; \}/);
    expect(COMPOSER_CSS).toMatch(/\.tk-btn \{[^}]*inline-size:32px; block-size:32px;/);
    expect(COMPOSER_CSS).toMatch(/\.tk-btn \{ inline-size:var\(--control-touch\); block-size:var\(--control-touch\); \}/);
  });
});
