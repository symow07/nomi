import { esc } from './layout.js';
import { t, assistantName } from './say.js';
import { flashBanner, type Flash } from './flash.js';
import { fieldRow } from './rows.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { QUESTION_MAX, type AskAnswer } from '../../pipeline/askAsCustomer.js';
import { TITLE_MAX, type Procedure } from '../../core/owner/procedures.js';
import { formatList } from '../../core/owner/i18n/format.js';

/**
 * JURY FIX D9 (2026-12-04) — "Ask it as a customer" on the Knowledge page (AGENT-29, AGENT-M5): one line to type what
 * a customer might write, and below it, after asking, what the assistant would answer and where the answer came from
 * (the taught facts the reply used, the product it was about), or that it would come to the owner and why. The
 * reading is the real turn, rolled back (src/pipeline/askAsCustomer.ts): nothing is sent or kept.
 */
export const ASK_PATH = '/app/assistant/knowledge/ask';
export const TOPICS_PATH = '/app/assistant/knowledge/to-you';

export function renderAskBox(locale: Locale, answer: AskAnswer | null): string {
  const name = assistantName(locale);
  const text = (k: MessageKey, p?: Record<string, string | number>) => esc(t(locale, k, p));
  const refused = answer && !answer.ok ? answer.reason : null;
  const fieldError = refused === 'empty' || refused === 'long' ? `<span class="fielderr" role="alert" id="ask-q-err">${text(`d9.ask.refused.${refused}`)}</span>` : undefined;
  const form = `<form method="post" action="${ASK_PATH}#ask" class="ak-askform">${fieldRow({
    label: t(locale, 'd9.ask.label'), forId: 'ask-q', error: fieldError,
    control: `<span class="ak-askline"><input id="ask-q" name="question" maxlength="${QUESTION_MAX}" placeholder="${text('d9.ask.placeholder')}" value="${esc(answer?.question ?? '')}"${fieldError ? ' aria-invalid="true" aria-describedby="ask-q-err" autofocus' : ''} /><button class="btn" type="submit">${text('d9.ask.button')}</button></span>`,
  })}</form>`;
  let shown = '';
  if (answer && !answer.ok && !fieldError) shown = `<p class="ak-askout" role="status">${text(`d9.ask.refused.${answer.reason}` as MessageKey, { name })}</p>`;
  if (answer && answer.ok) {
    const asked = `<p class="ak-askq"><span class="caption">${text('d9.ask.asked')}</span> <bdi>${esc(answer.question)}</bdi></p>`;
    const teach = `<a class="deeper" href="/app/assistant/knowledge?view=facts&amp;teach=${encodeURIComponent(answer.question)}#teach">${text('d9.ask.teach')}</a>`;
    if (answer.handed || answer.reply === null) {
      const why = answer.toYou.map((k) => t(locale, `takeover.reason.${k}` as MessageKey)).filter((w) => !w.startsWith('takeover.'));
      shown = `<div class="ak-askout" role="status">${asked}<p class="stateline">${why.length
        ? text('d9.ask.toYou', { why: formatList(locale, why) }) : text('d9.ask.toYouPlain')}</p>${answer.reply
        ? `<p class="caption">${text('d9.ask.told')}</p><blockquote class="ak-reply"><bdi>${esc(answer.reply)}</bdi></blockquote>` : ''}</div>`;
    } else {
      const facts = answer.facts.map((f) => `<li><span class="caption">${text('d9.ask.fact')}</span> <a href="${f.productId
        ? `/app/assistant/knowledge/products/${encodeURIComponent(f.productId)}#fact-${esc(f.id)}`
        : `/app/assistant/knowledge?view=facts&amp;q=${encodeURIComponent(f.label.slice(0, 200))}#fact-${esc(f.id)}`}"><bdi>${esc(f.label)}</bdi></a></li>`);
      const product = answer.product ? [`<li><span class="caption">${text('d9.ask.product')}</span> <a href="/app/assistant/knowledge/products/${encodeURIComponent(answer.product.id)}"><bdi>${esc(answer.product.name)}</bdi></a></li>`] : [];
      const from = [...product, ...facts];
      shown = `<div class="ak-askout" role="status">${asked}<p class="caption">${text('d9.ask.would', { name })}</p><blockquote class="ak-reply"><bdi>${esc(answer.reply)}</bdi></blockquote>
        <p class="caption">${text('d9.ask.from')}</p>${from.length ? `<ul class="ak-from">${from.join('')}</ul>` : `<p class="muted">${text('d9.ask.fromNone')}</p>`}<p>${teach}</p></div>`;
    }
  }
  return `<section class="ak-ask" id="ask" aria-labelledby="ask-h"><h2 id="ask-h">${text('d9.ask.title')}</h2><p class="muted">${text('d9.ask.lede', { name })}</p>${form}${shown}</section>`;
}

/**
 * JURY FIX D9 (AGENT-M8) — the topics that always come to the owner ("always give me complaints, wholesale and custom
 * orders"). A topic is a procedure of one step, the hand-off (rule 100): the analyser is already given every live
 * procedure's title and says which one a message starts, and a hand-off step is the `procedure_handoff` signal, set
 * before any writer. So no new table, no new signal and no prompt change: a topic is only a simpler way to write one.
 */
export const TOPIC_STEP = 'Hand it to me';
export const isTopic = (p: Procedure): boolean => p.steps.length === 1 && p.steps[0]!.kind === 'handoff';

export function renderTopicsPage(locale: Locale, owner: boolean, topics: readonly Procedure[], flash: Flash | null): string {
  const name = assistantName(locale);
  const text = (k: MessageKey, p?: Record<string, string | number>) => esc(t(locale, k, p));
  const list = topics.length === 0 ? `<p class="muted">${text('d9.topics.none')}</p>` : `<ul class="scard ak-topics">${topics.map((p) =>
    `<li class="srow"><span class="sr-main"><span class="sr-label"><bdi>${esc(p.title)}</bdi></span></span>${owner
      ? `<form method="post" action="${TOPICS_PATH}/${esc(p.id)}/remove" class="inline"><button class="btn ghost" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${text('d9.topics.removeAsk')}" aria-label="${esc(`${t(locale, 'd9.topics.remove')}: ${p.title}`)}">${text('d9.topics.remove')}</button></form>` : ''}</li>`).join('')}</ul>`;
  const form = !owner ? '' : `<form method="post" action="${TOPICS_PATH}" class="pform" id="new-topic">${fieldRow({
    label: t(locale, 'd9.topics.field'), forId: 'topic-title', desc: t(locale, 'd9.topics.hint'),
    control: `<input id="topic-title" name="title" required maxlength="${TITLE_MAX}" />`,
  })}<button class="btn send" type="submit">${text('d9.topics.add')}</button></form>`;
  return `<div class="assistant-knowledge"><h1 class="page">${text('d9.topics.title')}</h1>${flashBanner(flash)}<p class="muted">${text('d9.topics.lede', { name })}</p>${list}${form}</div>`;
}
