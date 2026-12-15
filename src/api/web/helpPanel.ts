import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import type { AdvisorModel } from '../../llm/ports.js';
import { t } from './say.js';
import { esc, deeper } from './layout.js';
import { BACK, solarSvg } from './icons.js';
import { flashBanner, type Flash } from './flash.js';
import { hasVideo } from './guide.js';
import { makeThrottle } from './throttle.js';
import { answerHelp, type HelpAnswer, type HelpTopic } from '../../advisor/help.js';
import type { AdvisorAnswer, AdvisorSpent } from '../../advisor/answer.js';
import { GUIDES, helpFor, notesFor, articleFor, articleLines, forCountry, guideTitle, guideDoor, guideLines as rawGuideLines, pageFrom, type GuideId, type PageNote, type PageArticle } from './helpTopics.js';
import { workspaceCountry } from './zone.js';
import { wordsHtml } from './layout.js';
import { HELP_MAIL_FIELDS, helpNoticeKey } from '../../core/owner/helpMail.js';
import { searchHelp } from './globalSearch.js';
import { dateFormat } from '../../core/owner/intl.js';

/**
 * Block 6.1 — HELP THAT ANSWERS. The profile pop-up's Help (profileMenu.ts; on a phone, More's), rule 196, is a door to
 * `/app/help/page?from=<the page>`: that page's two or three guides, a question box and "Still stuck? Write to us".
 * Without script it is a page of its own; with it, the app's one script lifts the page's `[data-card-body]` into the
 * sheet over the page (the profile card's way, liveScript.ts) — nothing new in the script.
 *
 *   · Who: anyone signed in reads the guides. The owner and team members ask and write; an accountant reads only
 *     (the advisor never answers an accountant, and the accountant's routes are the books').
 *   · Asking: the advisor's two calls over the help's guides (src/advisor/help.ts), the day's allowance asked first
 *     and what it used written on the workspace's ledger after — the advisor's own two ports. Nothing is kept.
 *   · Writing: the operator's mail (`write`), a few a workspace (in memory: three an hour, ten a day).
 *   · `from` is only ever read through `pageFrom` (a same-origin /app path); a value it refuses gives the general
 *     guides and no way back.
 */

export const HELP_MAX = 1000;

/** A guide's lines and title as this workspace reads them: the books guides' Moroccan lines only in Morocco (helpTopics.ts). */
const guideLines = (id: GuideId): MessageKey[] => rawGuideLines(id).map((k) => forCountry(k, workspaceCountry()));
const titleOf = (id: GuideId): MessageKey => forCountry(guideTitle(id), workspaceCountry());

export type HelpViewer = { readonly businessId: string; readonly personId: string; readonly role: 'owner' | 'staff' | 'accountant' };

export type HelpIO = {
  readonly viewer: (req: FastifyRequest) => HelpViewer | null;
  readonly locale: (req: FastifyRequest) => Locale;
  readonly page: (req: FastifyRequest, o: { readonly title: string; readonly active: string; readonly bodyHtml: string }) => string;
  /** The model that words the advisor's answers; null: questions cannot be answered here. */
  readonly model: AdvisorModel | null;
  readonly allowanceUsed: (businessId: string) => Promise<boolean>;
  readonly spent: (businessId: string, spent: AdvisorSpent) => Promise<void>;
  /** The operator's mail (exactly `HELP_MAIL_FIELDS`, src/core/owner/helpMail.ts); null: this installation has none. */
  readonly write: ((businessId: string, req: { words: string; page: string | null; role: 'owner' | 'staff' }) => Promise<'sent' | 'skipped' | 'failed'>) | null;
  readonly flashTo: (reply: FastifyReply, path: string, key: MessageKey, params?: Record<string, string>) => FastifyReply;
  readonly takeFlash: (req: FastifyRequest, reply: FastifyReply) => Flash | null;
  /** For tests: the clock the limits read. */
  readonly now?: () => number;
};

/**
 * The guides of a page, as the help question's topics: their English lines are the only facts it may use, and with
 * them the lines as the page shows them in `locale` — the only sentences the owner can be shown (src/advisor/help.ts).
 */
export const topicsFor = (path: string | null, locale: Locale = 'en'): HelpTopic[] => {
  const ids: GuideId[] = [...helpFor(path ?? '/app')];
  // The page's own guides first, then every other one, so a question about another page still finds its guide.
  for (const id of Object.keys(GUIDES) as GuideId[]) if (!ids.includes(id)) ids.push(id);
  return ids.map((id) => ({
    id, title: t('en', titleOf(id)), lines: guideLines(id).map((k) => t('en', k)), shown: guideLines(id).map((k) => t(locale, k)),
  }));
};

/**
 * H5 (jury fix) — Help's guides, asked by the one Copilot (advisor.ts `help`): a question its records' catalogue does
 * not know is answered here, in the guides' own lines as the page shows them, with the door to where it is done. A
 * guide that has no answer, or a failed call, leaves Copilot's own answer standing (`answer: null`); what was spent is
 * written down either way.
 */
export const helpForCopilot = (model: AdvisorModel) =>
  async (question: string, locale: Locale, from: string | null): Promise<{ readonly answer: AdvisorAnswer | null; readonly spent: AdvisorSpent }> => {
    const r = await answerHelp(model, question, topicsFor(from, locale), locale);
    const a = r.answer;
    if (a.kind === 'notYet') return { answer: { kind: 'none', text: t(locale, 'help.ask.notYet') }, spent: r.spent };
    if (a.kind !== 'answer' && a.kind !== 'guide') return { answer: null, spent: r.spent };
    const id = a.topic.id as GuideId;
    const keys = guideLines(id);
    const text = a.kind === 'answer' ? a.lines.map((i) => t(locale, keys[i]!)).join(' ')
      : [t(locale, 'help.ask.fromGuide', { guide: t(locale, titleOf(id)) }), ...keys.map((k) => t(locale, k))].join(' ');
    return { answer: { kind: 'fact', text, lines: [], phrased: true, door: { href: GUIDES[id].door, label: guideDoor(id) } }, spent: r.spent };
  };

// `from` has passed `pageFrom`: plain path characters only.
const helpHref = (from: string | null): string => `/app/help/page${from ? `?from=${from}` : ''}`;

/** The owner, 2026-11-29 ("not clear, not structured") and 2026-11-30 ("direct, without a lot of talking"): each guide is
 * a row that opens — every one closed until it is wanted, so the panel is its titles — its lines a short list, its video
 * and its door under them. A door to the page the help was opened from is not drawn. */
const here = (from: string | null, door: string): boolean => !!from && (from === door || from.startsWith(`${door}/`));

function guideHtml(locale: Locale, id: GuideId, open = false, from: string | null = null): string {
  const g = GUIDES[id];
  const video = g.video && hasVideo(g.video, locale)
    ? `<details class="help-video"><summary dir="auto">${esc(t(locale, 'help.video'))}</summary><video controls preload="none" playsinline poster="/assets/guide/${g.video}.${locale}.jpg" src="/assets/guide/${g.video}.${locale}.webm"><track kind="captions" default srclang="${locale}" src="/assets/guide/${g.video}.${locale}.vtt"></video></details>`
    : '';
  return `<li class="help-guide" id="guide-${id}"><details${open ? ' open' : ''}><summary><h2 dir="auto">${esc(t(locale, titleOf(id)))}</h2></summary>
    <div class="help-guide-body"><ul class="help-lines">${guideLines(id).map((k) => `<li dir="auto">${esc(t(locale, k))}</li>`).join('')}</ul>${video}
    ${here(from, g.door) ? '' : deeper(g.door, t(locale, guideDoor(id)))}</div></details></li>`;
}

/** Jury fix E6 — the page's own article (helpTopics.ts `PAGE_ARTICLES`): first, open, no door (it is this page). */
const articleHtml = (locale: Locale, a: PageArticle): string =>
  `<li class="help-guide help-article" id="page-${a.id}"><details open><summary><h2 dir="auto">${esc(t(locale, 'pageHelp.title'))}</h2></summary>
    <div class="help-guide-body"><ul class="help-lines">${articleLines(a).map((k) => `<li dir="auto">${esc(t(locale, k))}</li>`).join('')}</ul></div></details></li>`;

/** A settings page's longer explanation (helpTopics.ts `PAGE_NOTES`): drawn as a guide is, before the guides. */
const noteHtml = (locale: Locale, n: PageNote, open = false): string =>
  `<li class="help-guide help-note"><details${open ? ' open' : ''}><summary><h2 dir="auto">${wordsHtml(locale, n.title)}</h2></summary>
    <div class="help-guide-body"><ul class="help-lines">${n.lines.map((k) => `<li dir="auto">${wordsHtml(locale, k)}</li>`).join('')}</ul></div></details></li>`;

function answerHtml(locale: Locale, a: HelpAnswer): string {
  switch (a.kind) {
    // The lines the model chose, in the guide's own words as the page shows them — never the model's text.
    case 'answer': {
      const keys = guideLines(a.topic.id as GuideId);
      return a.lines.map((i) => `<p dir="auto">${esc(t(locale, keys[i]!))}</p>`).join('');
    }
    case 'guide': return `<p dir="auto">${esc(t(locale, 'help.ask.fromGuide', { guide: t(locale, titleOf(a.topic.id as GuideId)) }))}</p>
      <ul>${guideLines(a.topic.id as GuideId).map((k) => `<li dir="auto">${esc(t(locale, k))}</li>`).join('')}</ul>`;
    case 'notYet': return `<p dir="auto">${esc(t(locale, 'help.ask.notYet'))}</p>`;
    case 'unknown': return `<p dir="auto">${esc(t(locale, 'help.ask.unknown'))}</p>`;
    case 'failed': return `<p dir="auto">${esc(t(locale, 'help.ask.failed'))}</p>`;
  }
}

export type HelpView = {
  readonly from: string | null;
  readonly role: HelpViewer['role'];
  readonly canAsk: boolean;
  readonly canWrite: boolean;
  readonly asked?: { readonly question: string; readonly answer: string } | null;
  readonly refused?: MessageKey | null;
  readonly flash?: Flash | null;
};

/** The help page: also the card the shell's "?" lifts into its sheet (`data-card-body`). */
export function renderHelp(locale: Locale, v: HelpView): string {
  const asks = v.role !== 'accountant';
  const hidden = v.from ? `<input type="hidden" name="from" value="${esc(v.from)}">` : '';
  const ask = !asks ? '' : `<section class="help-ask" id="ask" aria-label="${esc(t(locale, 'help.ask.label'))}">
      ${v.asked ? `<div class="help-answer" role="status"><p class="help-you"><span class="muted">${esc(t(locale, 'help.ask.you'))}</span> <bdi>${esc(v.asked.question)}</bdi></p>${v.asked.answer}</div>` : ''}
      ${v.refused ? `<p class="fwarn" role="alert" dir="auto">${esc(t(locale, v.refused))}</p>` : ''}
      ${/* H5 (jury fix) — the question goes to the one Copilot, which opens in this panel's place. */''}${v.canAsk ? `<form method="post" action="/app/advisor" data-card-form><input type="hidden" name="panel" value="1">${hidden}
        <label class="sr" for="help-q" dir="auto">${esc(t(locale, 'help.ask.label'))}</label>
        <div class="help-composer"><textarea id="help-q" name="q" rows="2" maxlength="${HELP_MAX}" dir="auto" placeholder="${esc(t(locale, 'help.ask.label'))}" required></textarea>
        <button class="btn" type="submit">${esc(t(locale, 'help.ask.go'))}</button></div>
        <p class="hint" dir="auto">${esc(t(locale, 'copilot.side.helpHint'))}</p></form>`
        : `<p class="muted">${esc(t(locale, 'help.ask.unavailable'))}</p>`}
    </section>`;
  // "Still stuck?" is the last resort: closed until it is wanted (open after an answer, with the question carried over).
  const write = !asks ? '' : `<section class="help-write" id="write" aria-labelledby="help-write-h"><details${v.asked ? ' open' : ''}>
      <summary><h2 id="help-write-h" dir="auto">${esc(t(locale, 'help.write.title'))}</h2></summary><div class="help-guide-body">
      <p dir="auto">${esc(t(locale, 'help.write.lede'))}</p>
      <ul class="help-sends">${HELP_MAIL_FIELDS.map((f) => `<li dir="auto">${esc(t(locale, helpNoticeKey(f)))}</li>`).join('')}</ul>
      <p dir="auto">${esc(t(locale, 'help.write.promise'))}</p>
      ${v.canWrite ? `<form method="post" action="/app/help/write">${hidden}
        <label for="help-w" dir="auto">${esc(t(locale, 'help.write.label'))}</label>
        <textarea id="help-w" name="words" rows="3" maxlength="${HELP_MAX}" dir="auto" required>${esc(v.asked?.question ?? '')}</textarea>
        <button class="btn" type="submit">${esc(t(locale, 'help.write.go'))}</button></form>`
        : `<p class="muted">${esc(t(locale, 'help.write.cannot'))}</p>`}
    </div></details></section>`;
  return `<article class="help" data-card-body aria-labelledby="pc-name">
    ${v.from ? `<a class="back pc-open" href="${esc(v.from)}">${BACK}${esc(t(locale, 'help.back'))}</a>` : ''}
    <header class="help-head"><h1 class="page" id="pc-name" dir="auto">${esc(t(locale, 'help.title'))}</h1></header>
    ${v.flash ? flashBanner(v.flash) : ''}
    <ol class="help-guides">${((a) => a ? articleHtml(locale, a) : '')(articleFor(v.from ?? '/app'))}${notesFor(v.from ?? '/app').map((n) => noteHtml(locale, n)).join('')}${helpFor(v.from ?? '/app').map((id) => guideHtml(locale, id, false, v.from)).join('')}</ol>
    ${/* Rule 196: Help is one row in the profile pop-up and it opens here, so the help home is one link away. */ ''}<p class="help-all">${deeper('/app/help', t(locale, 'helpHome.all'))}</p>
    ${ask}${write}
  </article>`;
}

/**
 * JURY FIX E6 (2026-12-07) — THE HELP HOME, `/app/help` (it was a 404: DESIGN-39, DESIGN-M10). The rail's Help opens
 * it: one search over every guide (title and lines, in the viewer's language and in English), every guide as a row
 * that opens, "What's new", and Copilot for a question no guide answers (the question box stays on each page's own
 * help, the "?", until thread H merges it into Copilot). A query opens the guides it found.
 */
export const WHATS_NEW: readonly (readonly [day: string, key: MessageKey])[] = [
  ['2026-12-07', 'new.2026-12-07'], ['2026-12-04', 'new.2026-12-04'], ['2026-12-01', 'new.2026-12-01'], ['2026-11-30', 'new.2026-11-30'],
];

export function renderHelpHome(locale: Locale, o: { readonly q: string; readonly asks: boolean }): string {
  const q = o.q.trim().slice(0, 80);
  const found = q ? searchHelp(locale, q) : (Object.keys(GUIDES) as GuideId[]);
  const form = `<form class="search-form" method="get" action="/app/help" role="search">
    <label for="hh-q" class="sr">${esc(t(locale, 'helpHome.search'))}</label>
    <div class="search-row"><span class="search-field">${solarSvg('search-ic', 'magnifier', 20)}<input id="hh-q" name="q" type="search" value="${esc(q)}" maxlength="80" autocomplete="off" dir="auto" enterkeyhint="search" placeholder="${esc(t(locale, 'helpHome.search'))}" /></span>
    <button class="btn" type="submit">${esc(t(locale, 'search.go'))}</button></div></form>`;
  const ask = o.asks ? deeper('/app/assistant/ask', t(locale, 'helpHome.ask')) : '';
  const guides = found.length
    ? `<section aria-labelledby="hh-list"><h2 id="hh-list">${esc(q ? t(locale, 'helpHome.found', { q }) : t(locale, 'helpHome.all'))}</h2><ol class="help-guides">${found.map((id) => guideHtml(locale, id, q !== '')).join('')}</ol></section>`
    : `<p class="muted" role="status">${esc(t(locale, 'helpHome.none', { q }))}</p>${ask}`;
  const news = q ? '' : `<section class="help-new" aria-labelledby="hh-new"><h2 id="hh-new">${esc(t(locale, 'helpHome.new'))}</h2><ul class="help-lines">${
    WHATS_NEW.map(([day, key]) => `<li dir="auto"><time datetime="${day}">${esc(dateFormat(locale === 'ar' ? 'ar-u-nu-latn' : locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`)))}</time> · ${esc(t(locale, key))}</li>`).join('')}</ul></section>`;
  return `<article class="help help-home"><header class="help-head"><h1 class="page" dir="auto">${esc(t(locale, 'helpHome.title'))}</h1></header>
    ${form}${guides}${news}${found.length && o.asks ? `<p class="help-ask-copilot">${ask}</p>` : ''}</article>`;
}

export function helpRoutes(app: FastifyInstance, io: HelpIO): void {
  const now = io.now ?? Date.now;
  // "Write to us": three an hour and ten a day per workspace. In memory: a deploy forgets it (listed for the owner).
  const hourly = makeThrottle({ max: 3, windowMs: 60 * 60 * 1000 });
  const daily = makeThrottle({ max: 10, windowMs: 24 * 60 * 60 * 1000 });

  const draw = (req: FastifyRequest, reply: FastifyReply, viewer: HelpViewer, from: string | null, extra: Partial<HelpView> = {}) => {
    const locale = io.locale(req);
    return reply.type('text/html; charset=utf-8').header('cache-control', 'no-store').send(io.page(req, {
      title: t(locale, 'help.title'), active: 'home',
      bodyHtml: renderHelp(locale, {
        from, role: viewer.role, canAsk: io.model !== null, canWrite: io.write !== null,
        flash: io.takeFlash(req, reply), ...extra,
      }),
    }));
  };
  const field = (req: FastifyRequest, name: string): string => {
    const v = (req.body as Record<string, unknown> | null | undefined)?.[name];
    return typeof v === 'string' ? v : '';
  };
  const queryFrom = (req: FastifyRequest): string | null => pageFrom((req.query as Record<string, unknown> | undefined)?.['from']);

  app.get('/app/help', async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    const locale = io.locale(req);
    const raw = (req.query as Record<string, unknown> | undefined)?.['q'];
    return reply.type('text/html; charset=utf-8').header('cache-control', 'no-store').send(io.page(req, {
      title: t(locale, 'helpHome.title'), active: 'help',
      bodyHtml: renderHelpHome(locale, { q: typeof raw === 'string' ? raw : '', asks: viewer.role !== 'accountant' }),
    }));
  });

  app.get('/app/help/page', async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    return draw(req, reply, viewer, queryFrom(req));
  });

  app.post('/app/help/ask', async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    const from = pageFrom(field(req, 'from'));
    if (viewer.role === 'accountant') return reply.redirect(helpHref(from));
    const locale = io.locale(req);
    const question = field(req, 'q').trim();
    if (question === '') return draw(req, reply, viewer, from, { refused: 'help.ask.empty' });
    if (question.length > HELP_MAX) return draw(req, reply, viewer, from, { refused: 'help.ask.tooLong' });
    if (!io.model) return draw(req, reply, viewer, from, { refused: 'help.ask.unavailable' });
    if (await io.allowanceUsed(viewer.businessId).catch(() => true)) {
      return draw(req, reply, viewer, from, { refused: 'help.ask.allowance' });
    }
    const r = await answerHelp(io.model, question, topicsFor(from, locale), locale);
    await io.spent(viewer.businessId, r.spent);
    // The question is the owner's own words: nothing here logs it.
    return draw(req, reply, viewer, from, { asked: { question, answer: answerHtml(locale, r.answer) } });
  });

  app.post('/app/help/write', async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    const from = pageFrom(field(req, 'from'));
    const to = helpHref(from);
    if (viewer.role === 'accountant') return reply.redirect(to);
    const words = field(req, 'words').trim();
    if (words === '') return io.flashTo(reply, `${to}#write`, 'help.write.empty');
    if (!io.write) return io.flashTo(reply, `${to}#write`, 'help.write.cannot');
    const at = now();
    if (daily.spent(viewer.businessId, at) || !hourly.allow(viewer.businessId, at)) return io.flashTo(reply, `${to}#write`, 'help.write.limit');
    daily.allow(viewer.businessId, at);
    const r = await io.write(viewer.businessId, { words: words.slice(0, HELP_MAX), page: from, role: viewer.role })
      .catch(() => 'failed' as const);
    return io.flashTo(reply, `${to}#write`, r === 'sent' ? 'help.write.sent' : r === 'skipped' ? 'help.write.cannot' : 'help.write.failed');
  });
}
