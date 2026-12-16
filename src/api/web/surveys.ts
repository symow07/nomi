import { type Locale } from '../../core/owner/i18n/locale.js';
import { formatList } from '../../core/owner/i18n/format.js';
import type { Viewer } from '../../core/conversation/people.js';
import { SURVEY_CLOSED_SIGNED, SURVEY_LOCALES, SURVEY_SIGNED, surveyClosedText, surveyText, surveyThanksText, withBusiness, type SurveyLocale } from '../../core/conversation/survey.js';
import type { SurveyAnswer, SurveyFacts } from '../../db/surveys.js';
import { t, tn } from './say.js';
import { conversationUrl, esc } from './layout.js';
import { languageName } from './inbox.js';
import * as show from './values.js';
import { rowSwitch, pageHead } from './settingsPage.js';
import { deeper } from './layout.js';

/**
 * S6 (Phase 5, item 20) — HOW DID WE DO? The owner's switch, what it does and where, which languages are ready (a
 * sentence a reader signed), the last ninety days, and the latest answers with the buyer each came from. Staff see the
 * same, and that the owner decides.
 */
/** Rule 203 (the owner, 2026-12-16): the two questions' switches are set in Settings; Customers › Feedback reads the answers. */
export const FEEDBACK_SETTINGS_PAGE = '/app/assistant/feedback';

export function renderSurveySettings(locale: Locale, f: SurveyFacts, viewer: Viewer): string {
  const own: SurveyLocale = (SURVEY_LOCALES as readonly string[]).includes(locale) ? locale as SurveyLocale : 'en';
  const ready = SURVEY_LOCALES.filter((l) => SURVEY_SIGNED[l] !== undefined);
  const waiting = SURVEY_LOCALES.filter((l) => SURVEY_SIGNED[l] === undefined);
  const names = (ls: readonly string[]) => formatList(locale, ls.map((l) => languageName(locale, l)));
  const languages = ready.length === 0 ? t(locale, 'surveys.languages.none', { waiting: names(waiting) })
    : waiting.length === 0 ? t(locale, 'surveys.languages.all', { ready: names(ready) })
    : t(locale, 'surveys.languages.some', { ready: names(ready), waiting: names(waiting) });
  // Jury fixes A5 (DESIGN-22): on and off is the one switch, acting at once, as in Settings; staff read the state.
  const state = viewer.isOwner
    ? `<p class="fb-switch">${rowSwitch(locale, { action: '/app/surveys', on: f.on, label: t(locale, 'customers.feedback'), words: [t(locale, 'surveys.on'), t(locale, 'surveys.off')] })}</p>`
    : `<p><span class="pill${f.on ? ' ok' : ''}">${esc(t(locale, f.on ? 'surveys.on' : 'surveys.off'))}</span></p><p class="caption">${esc(t(locale, 'staff.ownerDecides'))}</p>`;
  // Jury fix K4 (0260) — the same kind of question after a conversation is closed: its own switch and its own sentence,
  // asked in a language only once a reader signed it there.
  const closedReady = SURVEY_LOCALES.filter((l) => SURVEY_CLOSED_SIGNED[l] !== undefined);
  const closedWaiting = SURVEY_LOCALES.filter((l) => SURVEY_CLOSED_SIGNED[l] === undefined);
  const closedLanguages = closedReady.length === 0 ? t(locale, 'surveys.closed.unsigned')
    : closedWaiting.length === 0 ? t(locale, 'surveys.languages.all', { ready: names(closedReady) })
    : t(locale, 'surveys.languages.some', { ready: names(closedReady), waiting: names(closedWaiting) });
  const closedState = viewer.isOwner
    ? `<p class="fb-switch">${rowSwitch(locale, { action: '/app/surveys/after-close', on: f.afterClose, label: t(locale, 'surveys.closed.label'), words: [t(locale, 'surveys.on'), t(locale, 'surveys.off')] })}</p>`
    : `<p><span class="pill${f.afterClose ? ' ok' : ''}">${esc(t(locale, f.afterClose ? 'surveys.on' : 'surveys.off'))}</span></p>`;
  return `${pageHead(t(locale, 'settings.feedback.title'), t(locale, 'settings.feedback.lede'))}
    <div class="feedback-layout"><div class="block"><h2>${esc(t(locale, 'customers.feedback'))}</h2>
      <p class="fdesc">${esc(t(locale, 'surveys.lede'))}</p>${state}
      <p class="fdesc">${esc(languages)}</p>
      <p class="caption">${esc(t(locale, 'surveys.asWritten'))}</p>
      <blockquote dir="auto">${esc(withBusiness(surveyText(own), f.business || '…'))}</blockquote>
      <p class="caption">${esc(t(locale, 'surveys.thanksWritten'))}</p>
      <blockquote dir="auto">${esc(withBusiness(surveyThanksText(own), f.business || '…'))}</blockquote></div>
    <div class="block"><h2>${esc(t(locale, 'surveys.closed.title'))}</h2>
      <p class="fdesc">${esc(t(locale, 'surveys.closed.lede'))}</p>${closedState}
      <p class="fdesc">${esc(closedLanguages)}</p>
      <p class="caption">${esc(t(locale, 'surveys.asWritten'))}</p>
      <blockquote dir="auto">${esc(withBusiness(surveyClosedText(own), f.business || '…'))}</blockquote></div></div>`;
}

/**
 * S6 (Phase 5, item 20) — HOW DID WE DO? Since rule 203 the page reads what was asked and answered; each question's
 * state is one line here, and its switch is in Settings (one door).
 */
export function renderSurveys(locale: Locale, f: SurveyFacts, answers: readonly SurveyAnswer[], _viewer: Viewer, now: Date): string {
  const pill = (on: boolean, label: string) => `<li class="row"><span>${esc(label)}</span><span class="pill${on ? ' ok' : ''}">${esc(t(locale, on ? 'surveys.on' : 'surveys.off'))}</span></li>`;
  const states = `<ul class="rows">${pill(f.on, t(locale, 'customers.feedback'))}${pill(f.afterClose, t(locale, 'surveys.closed.title'))}</ul>
      <p>${deeper(FEEDBACK_SETTINGS_PAGE, t(locale, 'settings.feedback.door'))}</p>`;
  const counts = f.asked === 0 ? `<p class="muted">${esc(t(locale, 'surveys.noneAsked'))}</p>`
    : `<ul class="rows"><li class="row"><span>${esc(t(locale, 'surveys.asked'))}</span><span>${esc(show.count(locale, f.asked))}</span></li>
        <li class="row"><span>${esc(t(locale, 'surveys.answered'))}</span><span>${esc(show.count(locale, f.answered))}</span></li>
        ${f.average === null ? '' : `<li class="row"><span>${esc(t(locale, 'surveys.average'))}</span><span>${esc(show.count(locale, f.average))} / 5</span></li>`}</ul>`;
  const latest = answers.length === 0 ? '' : `<h2>${esc(t(locale, 'surveys.latest'))}</h2>
    <ul class="rows">${answers.map((a) => `<li class="row"><a href="${esc(conversationUrl(a.conversationId))}"><bdi>${esc(a.buyer ?? t(locale, 'common.buyer'))}</bdi></a>
      <span>${esc(tn(locale, 'surveys.score', a.score))} <span class="muted">${esc(show.when(locale, a.answeredAt, now))}</span></span></li>`).join('')}</ul>`;
  return `<section class="customer-tools tool-feedback"><h1 class="page">${esc(t(locale, 'customers.feedback'))}</h1>
    <p class="lede">${esc(t(locale, 'surveys.lede'))}</p>
    <div class="feedback-layout"><div class="block">${states}</div>
    <div class="block"><h2>${esc(t(locale, 'surveys.lastNinety'))}</h2>${counts}${latest}</div></div></section>`;
}
