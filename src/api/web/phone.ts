import { DESIGN_TOKENS } from '../../core/owner/tokens.js';

/**
 * G5b — WHAT A PHONE NEEDS TO HOLD NOMI: the page it installs from (the
 * manifest) and the worker that shows an alert while Nomi is closed.
 *
 * The worker is the app's second script (the page's one is `live.<hash>.js`),
 * a deliberate change the plan names: a push arrives with no page open, and
 * only a worker the phone keeps can show it. It is served at `/sw.js`, never
 * cached, so a new build's worker replaces the old one. It does two things:
 * shows the alert Nomi sent (title, words, and where it leads), and opens that
 * place when the alert is tapped — only an address of this app, never one
 * handed to it from anywhere else.
 *
 * Rule 191 (the owner, 2026-12-15: Nomi installs on a phone, no app store) — and a third: when a page of the app
 * is opened with no connection, the worker shows `/offline` instead of the browser's own error. It keeps ONE thing,
 * that page, which reads nothing and names no workspace, fetched when the worker is installed. A page of the app is
 * always asked of the network first and never kept, so nothing a person signed in to can reach is ever stored, and
 * nothing one person saw can be shown to the next on the same phone. The page's script registers the worker as
 * `/sw.js?l=<the page's language>`, so the kept page is in the language the person chose (their cookie is not
 * sent for it). Language changes install the new offline page immediately. Let the browser activate its worker
 * after the current tabs close. Forcing activation during a navigation can strand the response in the retiring
 * worker, leaving the next Settings link stuck even after a 200. Anything that is not opening a page (a form,
 * a script, a picture, a live answer) is not touched at all.
 */
export const OFFLINE_PATH = '/offline';
const OFFLINE_KEPT = 'nomi-offline-1';

export const SERVICE_WORKER = `/* Nomi: the phone's own worker (G5b). Shows the alert Nomi sends; a tap opens the conversation. Rule 191: no connection, the offline page. */
'use strict';
var LANG = /^\\?l=[a-z]{2}$/.test(self.location.search || '') ? self.location.search : '';
var KEPT = '${OFFLINE_KEPT}' + LANG, OFFLINE = '${OFFLINE_PATH}' + LANG;
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(KEPT).then(function (c) { return c.add(new Request(OFFLINE, { cache: 'reload', credentials: 'omit' })); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return n !== KEPT; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.registration.navigationPreload ? self.registration.navigationPreload.enable() : 0; })
    .then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.mode !== 'navigate' || r.method !== 'GET') return;
  e.respondWith(Promise.resolve(e.preloadResponse).then(function (early) { return early || fetch(r); })
    .catch(function () { return caches.match(OFFLINE, { cacheName: KEPT }).then(function (page) { return page || Response.error(); }); }));
});
self.addEventListener('push', function (e) {
  var said = {};
  try { said = e.data ? e.data.json() : {}; } catch (x) { said = {}; }
  e.waitUntil(self.registration.showNotification(String(said.title || 'Nomi'), {
    body: String(said.body || ''),
    tag: String(said.url || 'nomi'),
    data: { url: String(said.url || '/app') },
    icon: '/assets/icon-192.png',
    badge: '/assets/icon-192.png'
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var to = (e.notification.data && e.notification.data.url) || '/app';
  var here = self.location.origin;
  if (to.charAt(0) !== '/' && to.indexOf(here + '/') !== 0) to = '/app';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (open) {
    for (var i = 0; i < open.length; i++) {
      var w = open[i];
      if (w.url.indexOf(here) === 0 && 'focus' in w) return (w.navigate ? w.navigate(to) : Promise.resolve()).then(function () { return w.focus(); });
    }
    return self.clients.openWindow(to);
  }));
});
`;

/** The install manifest: Nomi opens on its own, from the home screen, at the app. */
export function appManifest(): string {
  // The identity system (2026-10-04) — the installed app's bar is the brand, like the seal on its icon (2026-10-31).
  const { brand, paper } = DESIGN_TOKENS.color;
  return JSON.stringify({
    // Rule 191: `id` keeps an installed Nomi the same app if its start page ever moves.
    id: '/app', name: 'Nomi', short_name: 'Nomi', start_url: '/app', scope: '/', display: 'standalone',
    background_color: paper, theme_color: brand, categories: ['business', 'productivity'], prefer_related_applications: false,
    icons: [
      // The seal on the paper; the maskable one has more paper round it, so a launcher's circle or squircle keeps all of it.
      { src: '/assets/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/assets/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/assets/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });
}

/**
 * What the shell's head carries so a phone can install it (its colours are in the manifest). Rule 191: the
 * iPhone reads none of the manifest's words, so it is told here that Nomi opens full screen, under the name
 * "Nomi", with the phone's own light status bar (Android reads its bar's colour from the manifest).
 */
export const INSTALL_LINKS = `<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">`
  + `<meta name="mobile-web-app-capable" content="yes">`
  + `<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Nomi">`
  + `<meta name="apple-mobile-web-app-status-bar-style" content="default">`;
