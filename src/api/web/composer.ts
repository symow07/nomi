import type { Locale } from '../../core/owner/i18n/locale.js';
import { t } from './say.js';
import { esc, COMPOSER_JS } from './layout.js';
import { EMOJI_ROWS } from '../../core/owner/emoji.js';
import { icon } from './icons.js';
import { channelCarries, GIF_CHANNELS, VOICE_FORMATS } from '../../core/media/replyKinds.js';

/**
 * THE TOOLS OF A TYPING BOX (0247; the owner, 2026-12-01: "add these to the copilot input boxes and the conversation
 * box, they should be functional so people can add attachment and emojies … and also recording a voice message").
 *
 * One row of quiet marks at the box's foot. Each one WORKS or is not drawn: a channel that carries no file shows no
 * paperclip, a browser that cannot record shows no microphone (the script says what it can do; without it the row is
 * only the paperclip, which is a plain file field and needs none).
 *
 *   · the reply box (a conversation the reader holds): a picture or a PDF, an emoji, a voice message — each
 *     goes to the customer on the conversation's own channel, through the one send path;
 *   · Copilot's ask box (the full page and the pane beside a conversation): an emoji, and the microphone as the
 *     browser's own dictation — speech becomes words in the box, and nothing is asked until the reader presses Ask.
 *
 * The script is its own file (composerScript.ts), asked for by the one script where a page names it (`data-ap-src`).
 */


const mark = (id: Parameters<typeof icon>[0]): string => icon(id, 'tki');
const said = (locale: Locale, key: Parameters<typeof t>[1]): string => `<span class="sr">${esc(t(locale, key))}</span>`;

/**
 * The emoji picker: a mark that opens the rows; a tap puts the emoji where the caret is. The rows stand over the page
 * (the browser's top layer, `popover`), so no scrolling column or sliding pane cuts them off; the script opens them.
 */
function emojiPop(locale: Locale): string {
  return `<span class="tk-pop" data-tk-emoji><button type="button" class="tk-btn" data-tk-open aria-expanded="false" title="${esc(t(locale, 'composer.emoji'))}">${mark('emoji')}${said(locale, 'composer.emoji')}</button>
    <div class="tk-panel tk-emoji" popover="manual" role="group" aria-label="${esc(t(locale, 'composer.emoji'))}">${EMOJI_ROWS.map(([group, list]) => `<div class="tk-row" role="group" aria-label="${esc(t(locale, `composer.emoji.${group}` as Parameters<typeof t>[1]))}">${
      list.map((e) => `<button type="button" class="tk-e" data-tk-e>${e}</button>`).join('')}</div>`).join('')}</div></span>`;
}

const note = `<p class="tk-note" data-tk-note role="alert" hidden></p>`;

export type ReplyToolsInput = {
  readonly conversationId: string;
  readonly channel: string | null;
  /** The channel's own name, for "this browser cannot record a voice message WhatsApp accepts". */
  readonly channelName: string;
};

/**
 * The reply box's tools, INSIDE the reply form (so they find its box), and their trays. The fields here belong to
 * the forms `replyToolForms` draws outside it (`form=`): a form cannot stand inside another.
 */
export function replyTools(locale: Locale, d: ReplyToolsInput): { readonly tools: string; readonly trays: string } {
  const picture = channelCarries(d.channel, 'image');
  const file = channelCarries(d.channel, 'document');
  const voice = channelCarries(d.channel, 'audio') && d.channel !== null && VOICE_FORMATS[d.channel] !== undefined;
  const attachKey = file ? 'composer.attach' : 'composer.attach.picture';
  const accept = `image/jpeg,image/png,image/webp${d.channel && GIF_CHANNELS.includes(d.channel) ? ',image/gif' : ''}${file ? ',application/pdf' : ''}`;
  const tools = `<div class="tk" data-tk data-ap-src="${COMPOSER_JS}" role="group" aria-label="${esc(t(locale, 'composer.tools'))}">
      ${picture ? `<label class="tk-btn tk-clip" for="tk-file" title="${esc(t(locale, attachKey))}">${mark('file')}${said(locale, attachKey)}</label>
      <input class="sr" id="tk-file" type="file" name="file" form="tk-attach" accept="${accept}" required>` : ''}
      ${emojiPop(locale)}
      ${voice ? `<button type="button" class="tk-btn tk-mic" data-tk-voice data-types="${esc(VOICE_FORMATS[d.channel!]!.record.join('|'))}"
        data-cannot="${esc(t(locale, 'composer.voice.cannot', { channel: d.channelName }))}" data-blocked="${esc(t(locale, 'composer.voice.blocked'))}"
        title="${esc(t(locale, 'composer.voice'))}">${mark('voice')}${said(locale, 'composer.voice')}</button>` : ''}
    </div>`;
  const trays = `${picture ? `<div class="tk-tray tk-file"><span class="tk-name" data-tk-name dir="auto">${esc(t(locale, 'composer.attach.chosen'))}</span>
      <button class="btn" type="submit" form="tk-attach">${esc(t(locale, 'composer.attach.send'))}</button>
      <button type="button" class="tk-btn" data-tk-clear title="${esc(t(locale, 'composer.attach.remove'))}">${mark('discard')}${said(locale, 'composer.attach.remove')}</button></div>` : ''}
    ${voice ? `<div class="tk-tray tk-rec" data-tk-rec hidden><span class="tk-live" aria-hidden="true"></span>
      <span class="tk-state" data-tk-state role="status" data-recording="${esc(t(locale, 'composer.voice.recording'))}" data-ready="${esc(t(locale, 'composer.voice.ready'))}"></span>
      <bdi class="tk-time" data-tk-time>0:00</bdi><audio class="tk-audio" data-tk-audio controls hidden></audio>
      <button type="button" class="btn ghost" data-tk-stop>${esc(t(locale, 'composer.voice.stop'))}</button>
      <button type="button" class="btn" data-tk-send hidden>${esc(t(locale, 'composer.voice.send'))}</button>
      <button type="button" class="tk-btn" data-tk-discard title="${esc(t(locale, 'composer.voice.discard'))}">${mark('discard')}${said(locale, 'composer.voice.discard')}</button></div>` : ''}
    ${note}`;
  return { tools, trays };
}

/** The forms the reply box's file and recording are posted by: outside the reply form, with nothing to see. */
export function replyToolForms(d: ReplyToolsInput): string {
  const cid = encodeURIComponent(d.conversationId);
  return `<form id="tk-attach" method="post" enctype="multipart/form-data" action="/app/inbox/${cid}/attach" hidden></form>
    <form id="tk-voice" method="post" enctype="multipart/form-data" action="/app/inbox/${cid}/voice" hidden><input type="file" name="file" tabindex="-1"></form>`;
}

/** Copilot's tools, inside its ask box: an emoji, and the microphone as the browser's own dictation. */
export function askTools(locale: Locale, disabled = false): string {
  if (disabled) return '';
  return `<div class="tk tk-ask" data-tk data-ap-src="${COMPOSER_JS}" role="group" aria-label="${esc(t(locale, 'composer.tools'))}">
      ${emojiPop(locale)}
      <button type="button" class="tk-btn tk-dictate" data-tk-dictate aria-pressed="false" data-on="${esc(t(locale, 'composer.dictate.stop'))}" data-off="${esc(t(locale, 'composer.dictate'))}"
        data-blocked="${esc(t(locale, 'composer.voice.blocked'))}" data-unavailable="${esc(t(locale, 'composer.dictate.unavailable'))}" title="${esc(t(locale, 'composer.dictate'))}">${mark('voice')}<span class="sr" data-tk-said>${esc(t(locale, 'composer.dictate'))}</span></button>
    </div>${note}`;
}

/**
 * A NOTICE THAT POPS AND LEAVES (the owner, 2026-12-01: "It just sticks there … It should just pop as a notification
 * and then leaves", with "an X at the far edge"). The conversation page's notices stand over the thread's head, out of
 * the page's flow; the script takes each away after a few seconds, or at once on its X. `once` names a standing
 * notice (the assistant cannot write just now): seen in this browser session, it is not shown again. Without the
 * script a notice stays where it is, as it always did.
 */
export const toast = (locale: Locale, inner: string, once?: string): string => inner === '' ? ''
  : `<div class="pop-note" data-toast${once ? ` data-toast-once="${esc(once)}"` : ''}>${inner}<button type="button" class="tk-btn toast-x" data-toast-x title="${esc(t(locale, 'composer.notice.dismiss'))}">${said(locale, 'composer.notice.dismiss')}</button></div>`;

/** A page whose tools arrive later (Copilot's pane beside a conversation) names the script itself. */
export const composerScriptMark = (): string => `<span hidden data-ap-src="${COMPOSER_JS}"></span>`;
