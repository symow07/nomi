import type { Locale } from '../../core/owner/i18n/locale.js';
import type { CopilotPanelView } from './conversationAdvisor.js';
import { askTools } from './composer.js';
import { esc, conversationUrl, back, deeper } from './layout.js';
import { t } from './say.js';
import * as show from './values.js';
import { markDetail, copilotMark } from '../../core/owner/brand.js';

/**
 * THE COPILOT PANE (the owner, 2026-11-29: "there should be no customer" in it; "the Copilot … is just a snip from the
 * actual Copilot page"). One pane, Copilot alone: the customer's facts are their card and their page, opened from their
 * face and name in the head. Its mark is Copilot's own character (the owner, 2026-12-09), not Nomi's seal: Nomi is the one who
 * answers customers. The small orb is still drawn under an answer and on the door, and stays hidden (the owner, 2026-12-01).
 */
export function renderConversationTools(conversationId: string, locale: Locale): string {
  const href = `/app/inbox/${encodeURIComponent(conversationId)}/copilot`;
  return `<aside class="conversation-tools" id="conversation-tools" data-conversation-tools data-copilot-url="${href}" aria-label="${esc(t(locale, 'inbox.tools.ask'))}">
    <header class="ct-head">${/* The owner, 2026-11-30 (after Intercom's): the pane's own corner holds one control that folds it away, drawn as
        the pane it closes. Its words ("Back to conversation") are its name where the pane is the whole screen. */ ''}${back('#latest', t(locale, 'inbox.tools.close'), `data-close-tool title="${esc(t(locale, 'inbox.tools.collapse'))}"`)}
      <p class="ct-title">${copilotMark(20, 'cm', 'cm-pane')}<span>${esc(t(locale, 'inbox.tools.ask'))}</span></p>
    </header>
    ${/* Audit F13 — ONE line says the pane is opening, working, or could not answer: this one, above what it speaks of. The slot starts empty. */ ''}<p class="ct-status" data-tool-status role="status" aria-live="polite"
      data-loading="${esc(t(locale, 'inbox.tools.loading'))}" data-busy="${esc(t(locale, 'inbox.tools.busy'))}"
      data-failed="${esc(t(locale, 'inbox.tools.failed'))}" data-stale="${esc(t(locale, 'inbox.tools.stale'))}"
      data-no-composer="${esc(t(locale, 'inbox.tools.noComposer'))}" data-used="${esc(t(locale, 'inbox.tools.used'))}" dir="auto"></p>
    <div class="ct-recovery" data-tool-recovery hidden>
      <button class="btn" type="button" data-retry-tool>${esc(t(locale, 'inbox.tools.retry'))}</button>
      ${deeper(href, t(locale, 'inbox.tools.fullPage'))}
    </div>
    <div data-tool-content="ask"><div data-copilot-slot><div class="cp-waiting" aria-hidden="true"><i></i><i></i><i></i></div></div></div>
  </aside>`;
}

/** H3 (jury fix) — what one answer used of Copilot's allowance, and what is left today. */
export type Cost = { readonly calls: number; readonly left: number; readonly cap: number };

/** H3 — the line under an answer: what it cost (nothing, when the records answered alone) and what is left today. */
export function costLine(locale: Locale, c: Cost): string {
  const p = { n: show.count(locale, c.calls), left: show.count(locale, c.left), cap: show.count(locale, c.cap) };
  return `<p class="cp-cost caption muted" dir="auto">${esc(t(locale, c.calls === 0 ? 'copilotCost.free' : c.calls === 1 ? 'copilotCost.one' : 'copilotCost.other', p))}</p>`;
}

/** Copilot's mark: a small lit orb (no seal, no letters). Drawn by the stylesheet; it breathes while Copilot works. */
export const copilotOrb = (cls = ''): string => `<span class="cp-orb${cls ? ` ${cls}` : ''}" aria-hidden="true"></span>`;

/** Server sources are links into this workspace only, never model-supplied external destinations. */
function sourceHref(href: string): string | null {
  return /^\/app\/(?!\/)[^\s<>"\\]*$/.test(href) ? href : null;
}

/**
 * H1 (jury fix) — a workspace answer beside a conversation: its facts as lines, where they come from (links inside this
 * workspace only), and "Add to reply", which puts the answer's words in the reply box for the person to read, change and
 * send by the box's own button. Nothing is sent from here.
 */
function workspaceParts(locale: Locale, a: NonNullable<CopilotPanelView['answer']>): string {
  const links = (a.sources ?? []).flatMap((s) => { const href = sourceHref(s.href); return href ? [`<li><a href="${esc(href)}"><bdi>${esc(s.label)}</bdi></a></li>`] : []; });
  const lines = a.lines?.length ? `<ul class="cp-lines">${a.lines.map((l) => `<li><bdi>${esc(l)}</bdi></li>`).join('')}</ul>` : '';
  return `${lines && a.folded ? `<details class="cp-fact"><summary>${esc(t(locale, 'assistantAsk.sources'))}</summary>${lines}</details>` : lines}${
    links.length ? `<section class="cp-from"><h3>${esc(t(locale, 'inbox.tools.answerSources'))}</h3><ul>${links.join('')}</ul></section>` : ''}${
    a.insert ? `<form class="cp-insert" data-copilot-insert><input type="hidden" name="text" value="${esc(a.insert)}" /><button class="btn" type="submit" data-use-reply hidden>${esc(t(locale, 'inbox.tools.addToReply'))}</button></form>` : ''}`;
}

export function renderCopilotPanel(locale: Locale, view: CopilotPanelView): string {
  const base = `/app/inbox/${encodeURIComponent(view.conversationId)}/copilot`;
  const disabled = view.allowance !== 'available';
  const prompts = [
    ['last_order', 'inbox.tools.lastOrder'], ['summarise_chat', 'inbox.tools.summary'], ['draft_reply', 'inbox.tools.draft'],
  ] as const;
  const fact = (f: NonNullable<CopilotPanelView['answer']>['facts'][number], i: number): string => {
    const links = f.sources.flatMap((s) => {
      const href = s.href === `${base}#copilot-question` ? '#copilot-question' : sourceHref(s.href);
      return href ? [`<a href="${esc(href)}">${esc(s.label)}</a>`] : [];
    });
    return `<details class="cp-fact" id="cp-fact-${i}"><summary>${esc(f.label)} <bdi>${esc(f.value)}</bdi></summary>
      ${f.calculation ? `<p dir="auto">${esc(f.calculation)}</p>` : ''}
      ${links.length ? `<ul>${links.map((s) => `<li>${s}</li>`).join('')}</ul>` : `<p dir="auto">${esc(t(locale, 'inbox.tools.unsupported'))}</p>`}</details>`;
  };
  const reply = view.answer?.reply;
  // The owner, 2026-11-29: "the unnecessary comments, they're still everywhere" — and of the pane's last caption (history,
  // processor): "I would like it to be removed". What a question costs is said only when it cannot be asked; the processor
  // is named on the privacy page, and the history choice is still asked where it is the person's to make. The line under
  // the title ("Using the current conversation with …") is gone too, on the owner's word: the pane sits beside that conversation.
  return `<section class="copilot-panel${view.answer ? ' has-answer' : ''}" data-copilot-panel data-conversation-id="${esc(view.conversationId)}" data-revision="${esc(view.revision)}" aria-labelledby="copilot-title">
    ${back(conversationUrl(view.conversationId), t(locale, 'inbox.tools.close')).replace('class="back"', 'class="back cp-back"')}
    <header class="cp-head"><h2 id="copilot-title" tabindex="-1">${copilotMark(22, 'cm', 'cm-panel')}<span>${esc(t(locale, 'inbox.tools.ask'))}</span></h2>
    </header>
    ${/* The owner, 2026-11-30: before anything is asked, the seal rests faded in the middle of the pane. */ ''}${view.answer ? '' : `<div class="cp-seal" aria-hidden="true">${markDetail(120, null)}</div>`}
    ${/* The owner, 2026-11-30 (after Intercom's Copilot): an answer is set out in parts, not one block: a heading that says what this is, the words in their paragraphs, then what they rest on. */ ''}${view.answer ? `<section class="cp-answer" aria-label="${esc(t(locale, 'inbox.tools.answer'))}"><h3 class="cp-attribution">${copilotOrb('is-small')}<span>${esc(t(locale, view.intent ? `inbox.tools.head.${view.intent}` : 'inbox.tools.answer'))}</span></h3>${
        view.answer.text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p dir="auto">${esc(p)}</p>`).join('')}</section>
      ${view.answer.facts.length ? `<section class="cp-sources"><h3>${esc(t(locale, 'inbox.tools.sources'))}</h3>${view.answer.facts.map(fact).join('')}</section>` : ''}
      ${workspaceParts(locale, view.answer)}${view.cost ? costLine(locale, view.cost) : ''}` : ''}
    ${reply ? `<section class="cp-suggestion"><h3>${esc(t(locale, 'inbox.tools.suggestion'))}</h3><blockquote dir="auto">${esc(reply.text)}</blockquote>
      <form method="post" action="${base}/reply" data-copilot-use title="${esc(t(locale, 'inbox.tools.useHint'))}">
        <input type="hidden" name="q" value="${esc(view.asked)}" /><input type="hidden" name="intent" value="draft_reply" />
        <input type="hidden" name="revision" value="${esc(reply.revision)}" />
        <button class="btn" type="submit" data-use-reply hidden>${esc(t(locale, 'inbox.tools.use'))}</button>
      </form><noscript><p dir="auto">${esc(t(locale, 'inbox.tools.copyHint'))}</p></noscript></section>` : ''}
    <footer class="cp-history">${view.history.threadHref && sourceHref(view.history.threadHref) ? `<a href="${esc(view.history.threadHref)}">${esc(t(locale, 'inbox.tools.history'))}</a>` : ''}
      ${view.history.consent ? `<section class="cp-consent"><h3>${esc(t(locale, 'advisor.memory.title'))}</h3><p dir="auto">${esc(t(locale, 'advisor.memory.ask'))}</p><p dir="auto">${esc(t(locale, 'advisor.memory.what', { processor: view.history.processor }))} ${esc(t(locale, 'advisor.memory.off'))}</p><form method="post" action="/app/advisor/consent"><button class="btn" type="submit" name="choice" value="allow">${esc(t(locale, 'advisor.memory.allow'))}</button><button class="btn ghost" type="submit" name="choice" value="notnow">${esc(t(locale, 'advisor.memory.notNow'))}</button></form><a href="/privacy#advisor">${esc(t(locale, 'advisor.memory.more'))}</a></section>` : ''}
</footer>
    ${/* The owner, 2026-11-29: "the typing box should be at the bottom", with a glow of the brand rising into it. */ ''}<div class="cp-ask">
    ${/* The owner, 2026-11-30: the next things to ask stand in one box over the typing box, numbered. Before anything is
        asked they are the three starts; after an answer, the ones not just asked. Each is a real ask: nothing here acts alone. */ ''}${/* The owner, 2026-12-01: once something is asked, the cards go away. */ ''}${view.answer ? '' : `<section class="cp-follow" aria-labelledby="cp-follow-title"><h3 id="cp-follow-title">${esc(t(locale, 'inbox.tools.tryAsking'))}</h3>
    <div class="cp-prompts">${prompts.map(([intent, key], i) => `<form method="post" action="${base}" data-copilot-ask><input type="hidden" name="intent" value="${intent}" /><input type="hidden" name="q" value="${esc(t(locale, key))}" />${/* H2 (jury fix) — answered from the records, never by the model: open even when the allowance is used. */ ''}<button class="btn cp-prompt" type="submit"><bdi class="cp-n" aria-hidden="true">${i + 1}</bdi><span>${esc(t(locale, key))}</span></button></form>`).join('')}</div></section>`}
    <form method="post" action="${base}" class="cp-question" data-copilot-ask>
      <label class="sr" for="copilot-question">${esc(t(locale, 'inbox.tools.question'))}</label>
      <div class="cp-composer"><span class="cp-orbit" aria-hidden="true"><span class="cp-glow"></span><span class="cp-ring"></span></span><textarea id="copilot-question" name="q" maxlength="1000" rows="2" required dir="auto" placeholder="${esc(t(locale, 'inbox.tools.placeholder'))}"${disabled ? ' disabled' : ''}>${esc(view.asked)}</textarea>
      ${askTools(locale, disabled)}<button class="btn cp-send" type="submit"${disabled ? ' disabled' : ''}>${esc(t(locale, 'inbox.tools.submit'))}</button></div>
      ${disabled ? `<p class="cp-allowance" role="status" dir="auto">${esc(t(locale, `inbox.tools.allowance.${view.allowance}`))}</p>` : ''}
    </form>
    </div>
  </section>`;
}
