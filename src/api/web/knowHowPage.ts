import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { KNOW_HOW_STAGES } from '../../core/conversation/knowHowVault.js';
import type { VaultRow, VaultSourceRow, LearnedRow, LearnedFilter } from '../../db/knowHow.js';
import { LEARNED_FILTERS, LEARNED_PAGE } from '../../db/knowHow.js';
import { esc } from './layout.js';
import { t, assistantName } from './say.js';
import { languageName } from './inbox.js';
import * as show from './values.js';

/**
 * Rule 160 — "What Nomi knows" (/app/assistant/knows), one page with two views. Selling know-how: the vault (rule 159)
 * as the database holds it, by moment of the sale, each entry opening to what to do, what to avoid, what customers
 * write, the words said as written when no new reply can be written, and the works it is drawn from; below, every
 * work cited. Learned answers: the answer bank (rule 153), in use, waiting for the owner, or kept and not said again,
 * each with the question it answered. Read only, by the owner's word ("Nomi learns from everything").
 */
export const KNOWS_PATH = '/app/assistant/knows';
export type KnowsView = 'vault' | 'learned';
export const knowsView = (raw: unknown): KnowsView => (raw === 'learned' ? 'learned' : 'vault');

const SOURCE_KEYS = new Set(['sent_alone', 'model_draft', 'approved', 'owner_edited', 'owner_typed', 'model_unsent', 'model_refused']);
const WHY_KEYS = new Set(['personal', 'order', 'procedure', 'several_products', 'price_refused', 'identity', 'language_unknown',
  'test_conversation', 'not_sent', 'replaced']);

/** The know-how is written in English: on any other page it is marked so (rule 122). */
const en = (locale: Locale, html: string): string => (locale !== 'en' ? `<bdi lang="en" dir="ltr">${html}</bdi>` : html);

export function renderKnowsPage(locale: Locale, v:
  | { view: 'vault'; entries: readonly VaultRow[]; sources: readonly VaultSourceRow[] }
  | { view: 'learned'; filter: LearnedFilter; rows: readonly LearnedRow[]; counts: Readonly<Record<LearnedFilter, number>> }): string {
  const name = assistantName(locale);
  const text = (k: MessageKey, p?: Record<string, string | number>) => esc(t(locale, k, { name, ...p }));
  const tabs = `<nav class="ak-tabs" aria-label="${text('kh.view.label')}">${(['vault', 'learned'] as const).map((key) =>
    `<a href="${KNOWS_PATH}${key === 'vault' ? '' : '?view=learned'}"${key === v.view ? ' aria-current="page"' : ''}>${text(`kh.view.${key}`)}</a>`).join('')}</nav>`;
  const body = v.view === 'vault' ? vault(locale, text, v.entries, v.sources) : learned(locale, text, v.filter, v.rows, v.counts);
  return `<div class="assistant-knowledge kh-page"><h1 class="page">${text('kh.title')}</h1><p class="muted">${text('kh.lede')}</p>${tabs}${body}</div>`;
}

type Text = (k: MessageKey, p?: Record<string, string | number>) => string;

function vault(locale: Locale, text: Text, entries: readonly VaultRow[], sources: readonly VaultSourceRow[]): string {
  const cited = new Map(sources.map((s) => [s.id, s]));
  const alone = entries.filter((e) => e.say !== null).length;
  const head = `<p class="muted">${text('kh.vault.lede')}</p><p class="caption kh-count">${text('kh.vault.count', { count: show.count(locale, entries.length), alone: show.count(locale, alone) })}${
    locale === 'en' ? '' : ` ${text('kh.vault.english')}`}</p>`;
  const stages = KNOW_HOW_STAGES.map((stage) => {
    const here = entries.filter((e) => e.stage === stage);
    if (here.length === 0) return '';
    return `<section class="kh-stage" aria-labelledby="kh-${stage}"><h2 id="kh-${stage}">${text(`kh.stage.${stage}` as MessageKey)}</h2><ul class="kh-list">${
      here.map((e) => entry(locale, text, e, cited)).join('')}</ul></section>`;
  }).join('');
  const list = sources.map((s) => `<li id="src-${esc(s.id)}"><span class="kh-src">${s.url
    ? `<a href="${esc(s.url)}" rel="noopener noreferrer" target="_blank">${en(locale, esc(s.title))}</a>` : en(locale, `<cite>${esc(s.title)}</cite>`)}</span>
    <span class="caption">${en(locale, esc(s.author))}, <bdi>${esc(String(s.year))}</bdi> · ${text(`kh.kind.${s.kind}` as MessageKey)}</span></li>`).join('');
  return `${head}${stages}<section class="kh-sources" aria-labelledby="kh-sources"><h2 id="kh-sources">${text('kh.sources.title')}</h2><p class="muted">${text('kh.sources.lede')}</p><ul class="kh-srclist">${list}</ul></section>`;
}

/** A cue written for matching ("that s expensive", an apostrophe folded away) is not shown: its plain twin is. */
const readable = (xs: readonly string[]): string[] => xs.filter((x) => !/(^|\s)[a-z](\s|$)/.test(x));

function entry(locale: Locale, text: Text, e: VaultRow, cited: ReadonlyMap<string, VaultSourceRow>): string {
  const items = (xs: readonly string[]) => `<ul>${xs.map((x) => `<li>${en(locale, esc(x))}</li>`).join('')}</ul>`;
  const marks = [
    e.say ? `<span class="kh-mark">${text('kh.alone')}</span>` : '',
    e.guided > 0 ? `<span class="caption">${text('kh.guided', { count: show.count(locale, e.guided) })}</span>` : '',
    e.said > 0 ? `<span class="caption">${text('kh.said', { count: show.count(locale, e.said) })}</span>` : '',
  ].filter(Boolean).join('');
  // What customers write, in the owner's language (English where it has none): the cues are many, one language reads.
  const cueLang = (e.cues[locale] ?? []).length > 0 ? locale : 'en';
  const cues = Object.entries(e.cues).filter(([lang, xs]) => lang === cueLang && xs.length > 0).map(([lang, xs]) =>
    `<li><bdi lang="${esc(lang)}">${esc(readable(xs).slice(0, 8).join(' · '))}</bdi></li>`).join('');
  // The words for the owner's own language first when there are some, else every language it has words in.
  const say = e.say === null ? '' : (() => {
    const langs = Object.keys(e.say).filter((l) => (e.say![l] ?? []).length > 0);
    const shown = langs.includes(locale) ? [locale, ...langs.filter((l) => l !== locale)] : langs;
    return `<div class="kh-part"><h3>${text('kh.says')}</h3><ul class="kh-says">${shown.map((l) =>
      `<li><span class="caption">${esc(languageName(locale, l))}</span> <bdi lang="${esc(l)}">${esc(e.say![l]![0]!)}</bdi></li>`).join('')}</ul></div>`;
  })();
  const from = e.sources.map((id) => cited.get(id)).filter((s): s is VaultSourceRow => s !== undefined)
    .map((s) => `<a href="#src-${esc(s.id)}">${en(locale, esc(s.title))}</a>`).join(', ');
  return `<li><details class="kh-entry" id="kh-${esc(e.id)}"><summary><span class="kh-title">${en(locale, esc(e.title))}</span>${marks ? `<span class="kh-marks">${marks}</span>` : ''}</summary>
    <div class="kh-body"><p class="kh-principle">${en(locale, esc(e.principle))}</p>
    <div class="kh-two"><div class="kh-part"><h3>${text('kh.do')}</h3>${items(e.do)}</div><div class="kh-part"><h3>${text('kh.dont')}</h3>${items(e.dont)}</div></div>
    ${cues ? `<div class="kh-part"><h3>${text('kh.cues')}</h3><ul class="kh-cues">${cues}</ul></div>` : ''}${say}
    ${from ? `<p class="caption kh-from">${text('kh.cites')}: ${from}</p>` : ''}</div></details></li>`;
}

function learned(locale: Locale, text: Text, filter: LearnedFilter, rows: readonly LearnedRow[], counts: Readonly<Record<LearnedFilter, number>>): string {
  const filters = `<nav class="kh-filters" aria-label="${text('kh.view.learned')}">${LEARNED_FILTERS.map((f) =>
    `<a href="${KNOWS_PATH}?view=learned${f === 'active' ? '' : `&amp;show=${f}`}"${f === filter ? ' aria-current="true"' : ''}>${text(`kh.learned.filter.${f}`)} <span class="kh-n">${esc(show.count(locale, counts[f]))}</span></a>`).join('')}</nav>`;
  const why = (r: LearnedRow): string => {
    if (r.source === 'model_refused') return text('kh.why.check');
    const k = r.retiredBy && WHY_KEYS.has(r.retiredBy) ? r.retiredBy : r.whyNot.find((w) => WHY_KEYS.has(w));
    return k ? text(`kh.why.${k}` as MessageKey) : text('kh.why.other');
  };
  const list = rows.length === 0 ? `<p class="muted kh-empty">${text(`kh.learned.empty.${filter}`)}</p>` : `<ul class="kh-learned">${rows.map((r) => {
    const meta = [
      SOURCE_KEYS.has(r.source) ? text(`kh.source.${r.source}` as MessageKey) : '',
      esc(languageName(locale, r.language)),
      esc(show.dateYear(locale, r.createdAt)),
      filter === 'kept' ? why(r) : r.uses > 0 ? text('kh.learned.uses', { count: show.count(locale, r.uses) }) : '',
    ].filter(Boolean).join(' · ');
    return `<li class="kh-pair"><p class="kh-q"><span class="caption">${text('kh.learned.asked')}</span> <bdi lang="${esc(r.language)}">${esc(r.question)}</bdi></p>
      <blockquote class="ak-reply"><bdi lang="${esc(r.language)}">${esc(r.answer)}</bdi></blockquote><p class="caption">${meta}</p></li>`;
  }).join('')}</ul>`;
  const more = counts[filter] > LEARNED_PAGE ? `<p class="caption">${text('kh.learned.more', { count: show.count(locale, LEARNED_PAGE) })}</p>` : '';
  return `<p class="muted">${text('kh.learned.lede')}</p>${filters}${list}${more}`;
}
