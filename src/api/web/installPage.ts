import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { esc } from './layout.js';
import { t } from './say.js';

/**
 * Rule 191 (the owner, 2026-12-14/15: "people on the phone can download it without the App Store or Google Play")
 * — `/app/install`: how to put Nomi on a home screen, for the three kinds of device. Reached from the profile
 * pop-up and from Today's card on a phone. The page's script puts the device's own steps first
 * (`data-install-os`), shows the browser's own Install button where the browser offers one (`data-install-now`),
 * and says so when Nomi is already open as an installed app (`data-install-done`). Without the script every step
 * is still there, in order.
 */
export const INSTALL_PATH = '/app/install';

const DEVICES = ['ios', 'android', 'desktop'] as const;

export function renderInstall(locale: Locale, alerts: boolean): string {
  const steps = DEVICES.map((d) => `<section class="in-dev" data-install-os="${d}" aria-labelledby="in-${d}">
      <h2 id="in-${d}">${esc(t(locale, `install.${d}.title` as MessageKey))}</h2>
      <ol>${[1, 2, 3].map((n) => `<li>${esc(t(locale, `install.${d}.${n}` as MessageKey))}</li>`).join('')}</ol>
    </section>`).join('');
  const after = alerts
    ? `<p class="in-after"><span>${esc(t(locale, 'install.after'))}</span><a class="deeper" href="/app/settings/personal/notifications">${esc(t(locale, 'alerts.title'))}</a></p>`
    : '';
  return `<h1 class="page">${esc(t(locale, 'install.title'))}</h1>
  <div class="in-page">
    <p class="in-lead">${esc(t(locale, 'install.lead'))}</p>
    <p class="in-done" data-install-done hidden>${esc(t(locale, 'install.done'))}</p>
    <p class="in-now" data-install-now hidden><button class="btn send" type="button" data-install-go>${esc(t(locale, 'install.now'))}</button></p>
    <div class="in-devs">${steps}</div>
    ${after}
  </div>`;
}

/** The page's look: three plain columns on a computer, one under the other on a phone; the device's own first. */
export const INSTALL_CSS = `
.in-page { display:flex; flex-direction:column; gap:var(--space-16); max-inline-size:960px; }
.in-lead { margin:0; max-inline-size:60ch; color:var(--color-ink-secondary); }
.in-done[hidden], .in-now[hidden], .sp-a2hs .sp-btn[hidden] { display:none; }
.in-done, .in-now { margin:0; }
.in-devs { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:var(--space-16); }
.in-dev { display:flex; flex-direction:column; gap:var(--space-8); padding:var(--space-20); border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-surface); }
.in-dev h2 { margin:0; font-size:var(--font-size-base); font-weight:600; }
.in-dev ol { margin:0; padding-inline-start:var(--space-20); display:flex; flex-direction:column; gap:var(--space-8); }
.in-dev[data-mine] { order:-1; border-color:var(--color-ink); }
.in-after { margin:0; display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-12); }
@media (max-width:719px) { .in-devs { grid-template-columns:minmax(0, 1fr); } }
@media (display-mode:standalone) { .mp-install { display:none; } }
`;
