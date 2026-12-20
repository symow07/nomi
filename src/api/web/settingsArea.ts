import type {Locale} from '../../core/owner/i18n/locale.js';
import type {Viewer} from '../../core/conversation/people.js';
import {esc, SETTINGS_JS} from './layout.js';
import {icon} from './icons.js';
import {t} from './say.js';
import {flashBanner,type Flash} from './flash.js';
import {renderSettingsSearch} from './settingsSearch.js';
import {settingsMenu,type SettingsMark,type SettingsRowState} from './sections.js';
import type {MessageKey} from '../../core/owner/i18n/messages.js';
import type {SettingsFacts} from '../../db/settingsStates.js';
import type {SettingsGroup} from './settingsNavigation.js';
/** The navigation block (2026-11-25): the section sidebar (sections.ts) is Settings' one menu; this is the page's frame. */
export function settingsArea(body:string,locale:Locale,_path:string,_viewer:Viewer):string {
 // Rule 152: Settings is a window over the app; this is its way out. Rule 156: back to the page it opened over
 // (the script points it there); Today without the script.
 return `<div class="settings-area"><a class="sa-close" href="/app" data-close aria-label="${esc(t(locale,'pcard.close'))}">${icon('close','xi')}</a><div class="sa-content" data-ap-src="${SETTINGS_JS}">${body}</div></div>`;
}
/**
 * The settings overhaul (2026-11-27, rule 104; the owner's condition 1) — `/app/settings` is the MENU PAGE at every
 * width. The jury fixes (S1, 2026-12-01): each row says in one line what it holds and how it stands (Needs you, Done,
 * Off); the rows that need the seller come first; the desktop directory links to groups. Sign out
 * is on Account only. The older group addresses (`/app/settings/business`, `/personal`) show this same page.
 */
export function renderSettingsIndex(locale:Locale,flash:Flash|null,_viewer:Viewer,facts:SettingsMenuFacts|null=null,query=''):string {
 // Jury fix S2 (2026-12-04): the search field first; what it found above the menu, which stays whole below it.
 return `<h1 class="page">${esc(t(locale,'nav.settings'))}</h1>${flashBanner(flash)}${renderSettingsSearch(locale,query)}${settingsMenu(locale,settingsRowStates(locale,facts))}`;
}

/** What the menu's marks are read from: the workspace's facts (src/db/settingsStates.ts) and this person's own. */
export type SettingsMenuFacts = SettingsFacts & {
 /** This person can be reached by at least one alert route (e-mail, WhatsApp or a phone). */
 readonly alertsReach:boolean;
 /** This person has a name of their own. */
 readonly named:boolean;
 /** Books' three setup steps, as Books › Overview's card reads them; absent or null where not read (no mark drawn). */
 readonly books?:{readonly country:boolean;readonly opening:boolean;readonly accounts:boolean}|null;
};

/** Each row's one line and its mark. Without facts (a page drawn with none), every row has its line and no mark. */
export function settingsRowStates(locale:Locale,f:SettingsMenuFacts|null):Record<string,SettingsRowState> {
 const m=(needs:boolean):SettingsMark|undefined=>f===null?undefined:needs?'needs':'done';
 const bk=(needs:boolean):SettingsMark|undefined=>f?.books?needs?'needs':'done':undefined;
 const d=(k:MessageKey):string=>t(locale,k);
 return {
  '/app/settings/business/profile':{desc:d('settings.desc.profile'),mark:m(!!f&&(!f.sells||!f.country))},
  '/app/settings/business/hours':{desc:d('settings.desc.hours'),mark:m(!!f&&!f.hours)},
  '/app/settings/business/currency':{desc:d('settings.desc.currency'),mark:m(false)},
  '/app/settings/channels':{desc:d('settings.desc.channels'),mark:m(!!f&&f.channels===0)},
  // Jury fix E8: nothing on it has to be set, so it is never "Needs you".
  '/app/settings/apps':{desc:d('apps.desc'),mark:m(false)},
  // Rule 203: the rows for what was only reachable through another page. Nothing on them has to be set.
  '/app/settings/channels/chat':{desc:d('settings.desc.website')},
  '/app/settings/business/shopify':{desc:d('apps.shopify')},
  '/app/settings/billing#own-key':{desc:d('settings.desc.ownKey')},
  '/app/install':{desc:d('settings.desc.install')},
  '/app/assistant/feedback':{desc:d('settings.desc.feedback')},
  // Rule 158: the assistant's rows. Going live carries the mark its one row carried: Off when stopped, Needs you until
  // the setup is done. The others have nothing that must be set.
  '/app/assistant/go-live':{desc:d('settings.desc.goLive'),mark:f===null?undefined:f.stopped?'off':m(!f.setupDone)},
  '/app/assistant/permissions':{desc:d('settings.desc.permissions')},
  '/app/assistant/name':{desc:d('settings.desc.identity')},
  '/app/assistant/activity':{desc:d('settings.desc.activity')},
  '/app/assistant/knowledge':{desc:d('settings.desc.knowledge')},
  '/app/assistant/first-look':{desc:d('settings.desc.firstLook')},
  '/app/assistant/selling':{desc:d('settings.desc.selling')},
  '/app/assistant/promises':{desc:d('settings.desc.promises')},
  '/app/assistant/prices':{desc:d('settings.desc.prices')},
  '/app/assistant/knowledge/procedures':{desc:d('settings.desc.procedures')},
  '/app/assistant/knowledge/to-you':{desc:d('settings.desc.topics')},
  '/app/assistant/knows':{desc:d('settings.desc.knows')},
  '/app/assistant/knowledge/checks':{desc:d('settings.desc.checks')},
  '/app/assistant/practice':{desc:d('settings.desc.practice')},
  '/app/assistant/knowledge#ask-q':{desc:d('settings.desc.ask')},
  '/app/settings/team':{desc:d('settings.desc.team'),mark:m(false)},
  '/app/settings/billing':{desc:d('settings.desc.billing'),mark:m(!!f&&f.billingNeeds)},
  '/app/settings/business/data':{desc:d('settings.desc.data'),mark:m(false)},
  '/app/settings/personal/account':{desc:d('settings.desc.account'),mark:m(!!f&&!f.named)},
  '/app/settings/personal/notifications':{desc:d('settings.desc.notifications'),mark:m(!!f&&!f.alertsReach)},
  // Books: the three setup steps Books › Overview's card reads say Needs you until done; the three optional pages are
  // Done as they stand (nothing on them has to be set). Without the books' facts, no mark is guessed.
  '/app/settings/books/country':{desc:d('settings.desc.booksCountry'),mark:bk(!!f?.books&&!f.books.country)},
  '/app/settings/books/starting-balances':{desc:d('settings.desc.booksOpening'),mark:bk(!!f?.books&&!f.books.opening)},
  '/app/settings/books/accounts':{desc:d('settings.desc.booksAccounts'),mark:bk(!!f?.books&&!f.books.accounts)},
  '/app/settings/books/invoices-out':{desc:d('settings.desc.booksInvoices'),mark:bk(false)},
  '/app/settings/books/connections':{desc:d('settings.desc.booksConnections'),mark:bk(false)},
  '/app/settings/books/fields':{desc:d('settings.desc.booksFields'),mark:bk(false)},
  // Jury fix I5 (rule 144): Books off, the group's one row is the switch, saying what Books is.
  '/app/settings/books/switch':{desc:d('booksOn.lede'),mark:f===null?undefined:'off'},
 };
}
/** The navigation block: a group's pages are listed in the section sidebar, so the page draws no row of tabs. */
export function settingsPageLinks(_locale:Locale,_group:SettingsGroup,_path:string,_viewer:Viewer):string {
 return '';
}
