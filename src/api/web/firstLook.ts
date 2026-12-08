import { esc } from './layout.js';
import { t, assistantName } from './say.js';
import { flashBanner, type Flash } from './flash.js';
import { fieldRow } from './rows.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { formatList } from '../../core/owner/i18n/format.js';
import { MESSAGES_MAX, PRODUCTS_MAX, type FirstLookResult } from '../../pipeline/firstLook.js';
import type { VerdictCounts } from '../../db/firstLook.js';
import * as show from './values.js';

/**
 * JURY FIX J4 (2026-12-07) — the free first look: paste a few real customer messages (and a product list, if you
 * like), see the drafts, and say for each whether you would send it as it is, with a small edit, or rewrite it. The
 * drafts are the real turn's, rolled back (src/pipeline/firstLook.ts); only the answers are kept (0264).
 */
export const LOOK_PATH = '/app/assistant/first-look';
export const LOOK_VERDICT_PATH = '/app/assistant/first-look/verdicts';
export const VERDICTS = ['as_is', 'small_edit', 'rewrite'] as const;
export type Verdict = typeof VERDICTS[number];

export type LookInput = { readonly messages: string; readonly products: string };

export function renderFirstLook(locale: Locale, o: {
  readonly input: LookInput | null; readonly result: FirstLookResult | null; readonly counts: VerdictCounts; readonly flash: Flash | null;
}): string {
  const name = assistantName(locale);
  const text = (k: MessageKey, p?: Record<string, string | number>) => esc(t(locale, k, p));
  const refused = o.result && !o.result.ok ? o.result.reason : null;
  const fieldError = refused === 'empty' || refused === 'long'
    ? `<span class="fielderr" role="alert" id="look-m-err">${text(`j4.refused.${refused}`, { n: MESSAGES_MAX })}</span>` : undefined;
  const form = `<form method="post" action="${LOOK_PATH}#drafts" class="pform">
    ${fieldRow({ label: t(locale, 'j4.messages.label'), forId: 'look-m', desc: t(locale, 'j4.messages.desc', { n: MESSAGES_MAX }), error: fieldError,
      control: `<textarea id="look-m" name="messages" rows="8" maxlength="${MESSAGES_MAX * 520}"${fieldError ? ' aria-invalid="true" aria-describedby="look-m-err" autofocus' : ''}>${esc(o.input?.messages ?? '')}</textarea>` })}
    ${fieldRow({ label: t(locale, 'j4.products.label'), forId: 'look-p', desc: t(locale, 'j4.products.desc'),
      control: `<textarea id="look-p" name="products" rows="5" maxlength="${PRODUCTS_MAX}">${esc(o.input?.products ?? '')}</textarea>` })}
    <button class="btn send" type="submit">${text('j4.button')}</button>
  </form>`;

  let shown = '';
  if (refused && !fieldError) shown = `<p role="status" id="drafts">${text(`j4.refused.${refused}` as MessageKey, { name, n: MESSAGES_MAX })}</p>`;
  if (o.result && o.result.ok) {
    const items = o.result.drafts.map((d, i) => {
      const asked = `<p><span class="caption">${text('j4.wrote')}</span> <bdi>${esc(d.message)}</bdi></p>`;
      let body: string;
      if (d.handed) {
        const why = d.toYou.map((k) => t(locale, `takeover.reason.${k}` as MessageKey)).filter((w) => !w.startsWith('takeover.'));
        body = `<p class="stateline">${why.length ? text('d9.ask.toYou', { why: formatList(locale, why) }) : text('d9.ask.toYouPlain')}</p>${d.reply
          ? `<p class="caption">${text('d9.ask.told')}</p><blockquote class="ak-reply"><bdi>${esc(d.reply)}</bdi></blockquote>` : ''}`;
      } else {
        body = `<p class="caption">${text('d9.ask.would', { name })}</p><blockquote class="ak-reply"><bdi>${esc(d.reply ?? '')}</bdi></blockquote>`;
      }
      const choices = VERDICTS.map((v) => `<label class="check"><input type="radio" name="v${i}" value="${v}" /> ${text(`j4.verdict.${v}`)}</label>`).join('');
      return `<li class="ak-askout">${asked}${body}
        <fieldset class="choices"><legend>${text('j4.verdict.ask')}</legend>${choices}</fieldset>
        <input type="hidden" name="h${i}" value="${d.handed ? '1' : '0'}" /><input type="hidden" name="p${i}" value="${esc(d.path)}" /></li>`;
    }).join('');
    const used = o.result.products > 0 ? `<p class="muted">${text('j4.productsUsed', { n: o.result.products })}</p>` : '';
    shown = `<section id="drafts" aria-labelledby="drafts-h" role="status"><h2 id="drafts-h">${text('j4.drafts.title')}</h2>${used}
      <form method="post" action="${LOOK_VERDICT_PATH}" class="pform"><input type="hidden" name="n" value="${o.result.drafts.length}" />
      <ol class="rows">${items}</ol>
      <button class="btn send" type="submit">${text('j4.verdict.save')}</button></form></section>`;
  }
  const c = o.counts;
  const tally = c.asIs + c.smallEdit + c.rewrite === 0 ? '' : `<p class="muted">${text('j4.tally', {
    asIs: show.isolate(locale, String(c.asIs)), small: show.isolate(locale, String(c.smallEdit)), rewrite: show.isolate(locale, String(c.rewrite)) })}</p>`;
  return `<div class="assistant-knowledge"><h1 class="page">${text('j4.title')}</h1>${flashBanner(o.flash)}
    <p class="muted">${text('j4.lede', { name })}</p>${form}${shown}${tally}</div>`;
}
