import { t } from './say.js';
import { emojiMark } from './emojiMark.js';
import { esc, deeper, todoMark, wordsHtml } from './layout.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { captionKeys, firstStepButton, STEP_ACTION, WRITTEN_PATH_STEPS, renderSetupMilestones, type SetupMilestonesOptions } from './guide.js';
import { namesWantedLines } from './namesWanted.js';
import type { SetupMilestones } from '../../core/onboard/setupMinutes.js';
import type { NamesWanted, SetupStep } from '../../db/setup.js';
import { TEST_NUMBERS_HREF, type GoLiveList, type GoLiveStep, type GoLiveStepKey } from '../../db/goLive.js';
import type { Viewer } from '../../core/conversation/people.js';
import * as show from './values.js';

/**
 * Jury fix D1 — THE ONE READINESS LIST, drawn once (Getting started). Built from the guide's own step cards (no new
 * pattern): one heading per step, its state, its own door, how to do it while it is open, and the minutes it takes.
 * The count is said here and nowhere else: every other page links here (`goLive.seeList`) and repeats no number.
 */
const SETUP_OF: Partial<Record<GoLiveStepKey, SetupStep>> = { profile: 'profile', products: 'products', channel: 'channels' };

const LABEL: Readonly<Record<GoLiveStepKey, MessageKey>> = {
  profile: 'factory.next.profile', products: 'factory.next.products', prices: 'pilot.item.priceRules',
  knowledge: 'pilot.item.knowledge', claims: 'pilot.item.claims', channel: 'factory.next.channels',
  practice: 'pilot.item.ready', outside: 'pilot.nomiChecks', start: 'pilot.attest.owner_ready',
};

const HELP: Partial<Readonly<Record<GoLiveStepKey, MessageKey>>> = {
  prices: 'pilot.blocker.priceRules', knowledge: 'pilot.blocker.knowledge', claims: 'pilot.blocker.claims',
};

/** Steps whose page only the owner may open. */
const OWNER_ONLY: ReadonlySet<GoLiveStepKey> = new Set(['prices']);

export type GoLiveRender = {
  readonly list: GoLiveList;
  readonly viewer: Viewer;
  readonly names?: readonly NamesWanted[];
  readonly milestones?: { readonly milestones: SetupMilestones } & SetupMilestonesOptions;
};

function help(step: GoLiveStep, locale: Locale, name: string): string[] {
  const setup = SETUP_OF[step.key];
  if (setup) return captionKeys(setup).filter((_, i) => i > 0 || !WRITTEN_PATH_STEPS.has(setup)).map((k) => wordsHtml(locale, k, { name }));
  const key = HELP[step.key];
  return key ? [esc(t(locale, key, { name }))] : [];
}

function action(step: GoLiveStep, v: GoLiveRender, locale: Locale, name: string): string {
  const owner = v.viewer.isOwner;
  const forms: string[] = [];
  if (owner && step.key === 'claims') forms.push(`<form method="post" action="/app/onboarding/attest" class="inline"><input type="hidden" name="which" value="claims_reviewed" /><button class="btn" type="submit">${esc(t(locale, 'pilot.claims.none'))}</button></form>`);
  if (owner && step.key === 'practice' && !v.list.selfServe) forms.push(`<form method="post" action="/app/onboarding/validate" class="inline"><button class="btn" type="submit">${esc(t(locale, 'pilot.validate'))}</button></form>`);
  if (step.key === 'start' && step.href !== TEST_NUMBERS_HREF) {
    return owner ? `<form method="post" action="/app/onboarding/attest" class="inline"><input type="hidden" name="which" value="owner_ready" /><button class="btn" type="submit">${esc(t(locale, 'pilot.attest.confirm'))}</button></form>`
      : `<span class="muted">${esc(t(locale, 'staff.ownerDecides'))}</span>`;
  }
  // Never a door that opens only onto a refusal: the price limits are the owner's page (phase 4a).
  if (!owner && OWNER_ONLY.has(step.key)) return `<span class="muted">${esc(t(locale, 'staff.ownerDecides'))}</span>`;
  const href = step.key === 'profile' ? step.href + '?from=setup' : step.href;
  const label = t(locale, STEP_ACTION[step.key], { name });
  const door = v.list.next === step.key && owner && step.key !== 'start' ? firstStepButton(locale, step.key) : deeper(href, label);
  return door + forms.join('');
}

export const sellerSteps = (list: GoLiveList): GoLiveStep[] => list.steps.filter(step => step.key !== 'outside');

export function renderGoLiveList(v: GoLiveRender, locale: Locale, name: string): string {
  const l = v.list;
  const draw = (step: GoLiveStep) => {
    const done = step.state === 'done';
    const label = esc(t(locale, step.key === 'practice' && !l.selfServe ? 'pilot.item.sandbox' : LABEL[step.key], { name }));
    const em = emojiMark(`setup.${step.key}`);   // rule 185: one emoji per step, the same as its Help guide's where both exist
    if (step.state === 'waiting') {
      // Not the owner's to do (w4-today-setup-06): a dash, never the to-do ○, and no door.
      return `<li class="guide-step" id="step-${step.key}"><div class="gs-heading"><h2 class="gs-h">${em}${label}</h2></div>
        <p class="muted">— ${esc(t(locale, 'pilot.nomiChecks.todo'))} ${esc(t(locale, 'launch.wait'))}</p></li>`;
    }
    const words = done ? [] : help(step, locale, name);
    const minutes = done || step.minutes === 0 ? '' : ` <span class="muted gs-min">${esc(t(locale, 'goLive.minutes', { n: show.count(locale, step.minutes) }))}</span>`;
    return `<li class="guide-step${done ? ' done' : ''}${l.next === step.key ? ' next' : ''}" id="step-${step.key}">
      <div class="gs-heading">
        <h2 class="gs-h">${em}${label}</h2>
        <span class="pill${done ? ' ok' : ''}">${done ? '' : `${todoMark()} `}${esc(t(locale, done ? 'guide.done' : 'guide.todo'))}</span>${minutes}
        ${done ? '' : action(step, v, locale, name)}
      </div>
      ${words.length ? `<details class="gs-help"${l.next === step.key ? ' open' : ''}>
        <summary>${wordsHtml(locale, 'area1.setup.help')}</summary>
        <ol class="gs-words">${words.map((w) => `<li>${w}</li>`).join('')}</ol>
      </details>` : ''}
      ${step.key === 'products' && !done ? namesWantedLines(locale, v.names ?? []) : ''}
    </li>`;
  };
  const mine = sellerSteps(l);
  const items = mine.map(draw).join('');
  const checks = l.steps.filter(step => step.key === 'outside');
  const team = checks.length ? `<ul class="guide">${checks.map(draw).join('')}</ul>` : '';
  const count = { done: show.count(locale, mine.filter(step => step.state === 'done').length), total: show.count(locale, mine.length) };
  const progress = esc(l.minutesLeft > 0
    ? t(locale, 'goLive.progress', { ...count, minutes: show.count(locale, l.minutesLeft) })
    : t(locale, 'goLive.progress.done', count));
  const head = v.milestones
    ? `<details class="gs-progress" data-readiness-count><summary>${progress} · ${esc(t(locale, 'guide.progress.times'))}</summary>${
        renderSetupMilestones(v.milestones.milestones, locale, v.milestones)}</details>`
    : `<p class="gs-progress" data-readiness-count>${progress}</p>`;
  const verdict = l.complete ? `<p class="verdict ok">${emojiMark('setup.done')}${esc(t(locale, 'launch.done'))}</p>` : '';
  // Jury fix J4 — before any card or channel: the drafts for the owner's own customer messages, one tap from the list.
  return `<h2 class="sub3">${esc(t(locale, 'launch.mine'))}</h2>${head}${verdict}<p>${deeper('/app/assistant/first-look', t(locale, 'j4.door'))}</p><ol class="guide setup-steps">${items}</ol>${team}
    <p>${deeper('/app/assistant/permissions', t(locale, 'launch.permissions'))}</p>`;
}

/** Every page but Go live: a door to the list, never a number (D1). */
export const goLiveDoor = (locale: Locale): string => deeper('/app/assistant/go-live', t(locale, 'goLive.seeList'));
