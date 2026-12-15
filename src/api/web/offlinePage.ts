import type { Locale } from '../../core/owner/i18n/locale.js';
import { markSmall } from '../../core/owner/brand.js';
import { esc, publicFrame } from './layout.js';
import { t } from './say.js';

/**
 * Rule 191 — what an installed Nomi shows when a page is opened with no connection (the phone's worker keeps this
 * one page, phone.ts). It reads nothing and names no workspace, so the worker may keep it for anyone on the phone.
 * Every rule and the mark are inside it; nothing is fetched. "Try again" opens the app again.
 */
export function renderOffline(locale: Locale): string {
  return publicFrame({
    locale, title: `${t(locale, 'offline.title')} · Nomi`, noindex: true, mainClass: 'offline',
    extraCss: `main.offline { min-block-size:80vh; display:flex; flex-direction:column; justify-content:center; align-items:center; text-align:center; gap:var(--space-16); }
main.offline h1 { margin:0; } main.offline p { margin:0; max-inline-size:32ch; }
main.offline a.retry { display:inline-flex; align-items:center; min-block-size:44px; padding:0 var(--space-24); border-radius:999px; background:var(--color-ink); color:var(--color-surface); text-decoration:none; font-weight:600; }`,
    body: `${markSmall(48, null)}
    <h1>${esc(t(locale, 'offline.title'))}</h1>
    <p>${esc(t(locale, 'offline.body'))}</p>
    <p><a class="retry" href="/app">${esc(t(locale, 'offline.retry'))}</a></p>`,
  });
}
