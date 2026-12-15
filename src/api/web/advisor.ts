import { stateBlock, stateNext } from './stateBlock.js';
import { markDetail, copilotMark } from '../../core/owner/brand.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import type { Db } from '../../db/client.js';
import type { AdvisorModel } from '../../llm/ports.js';
import { messages } from '../../core/owner/i18n/messages.js';
import { t, businessName } from './say.js';
import { copilotOrb, costLine, type Cost } from './copilotPanel.js';
import { solarSvg } from './icons.js';
import { askTools } from './composer.js';
import { esc, deeper, back } from './layout.js';
import { pageFrom } from './helpTopics.js';
import { flashBanner, type Flash } from './flash.js';
import * as show from './values.js';
import { answerFollowUp, answerFromRecords, knownQuestion, KNOWN_QUESTIONS, type AdvisorAnswer, type AdvisorSpent } from '../../advisor/answer.js';
import type { AdvisorMemory, KeptTurn, ThreadRow, MemoryState } from '../../advisor/memory.js';
import type { Picture } from '../../advisor/picture.js';
import { pictureHtml } from './askPicture.js';
import { hereOf, type Here } from '../../advisor/here.js';

/**
 * THE ADVISOR (the advisor batch, 2026-10-06; docs/architecture/ADVISOR-GROUNDING.md, approved). The owner asks; the
 * answer's facts come only from src/advisor/reads.ts — read-only queries, in the asker's own workspace —
 * and the model only words them, checked (src/advisor/check.ts). Missing data is said in a fixed sentence,
 * never a figure. Advice is labelled as advice.
 *
 * THE WALL, at the code level:
 *   · Signed in only: anyone the session does not know — any customer — is sent to sign in.
 *   · Read-only by construction. This module and what it reaches import no sender, queue, pipeline or
 *     setting; the database is reached only through src/advisor/reads.ts, whose imports are read functions
 *     only, on a pool that is read-only at the server (`createReadOnlyDb`), each read in its own
 *     transaction opened `read only`. app.ts hands it five things: who is asking, their language, the
 *     shell, that pool, and the model. There is no tool, button or path from here to a send, a price or a
 *     setting. tests/parity/advisor-build.test.ts holds the import graph; tests/integration/advisor-build
 *     .test.ts proves a write through its pool is refused, and that asking writes nothing.
 *   · Kept only with consent (0130; docs/architecture/ADVISOR-MEMORY.md). The owner switches history on for the workspace
 *     (D1), each person says yes or "Not now" on a card after an answer, and only then is a question and its
 *     answer kept — sealed, in that person's own history, which nobody else can read (D2). Without it, a
 *     question and its answer are drawn once and forgotten. The routes are handed a narrow port for it
 *     (`AdvisorMemory`), never a writable pool. History only helps understand a follow-up; it is NEVER a
 *     source of facts (src/advisor/answer.ts). The routes log quietly: a question is the owner's own words.
 */

/** The longest question the box takes. */
export const ADVISOR_MAX = 1000;

export type AdvisorViewer = {
  readonly businessId: string;
  readonly viewerId: string;
  /** The signed-in person's own name, for "Hello, {name}"; null: none on record (the access code's session). */
  readonly name?: string | null;
};

/**
 * A name that is the person's own, or null. The access code's owner is a stand-in ('owner') or a row born with
 * the business's name (people.ts, ownerPerson): neither is a person's name, and the page then says only "Hello".
 */
export function ownName(person: { readonly id: string; readonly name: string } | null | undefined, business: string | null): string | null {
  const name = (person?.name ?? '').trim();
  if (!person || person.id === 'owner' || name === '') return null;
  const same = (x: string) => x.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  return business !== null && same(name) === same(business) ? null : name;
}

/** Everything the advisor's routes are given. Nothing else reaches them. */
export type AdvisorIO = {
  /** Who is asking: a signed-in person of the account, or null (never a customer). */
  readonly viewer: (req: FastifyRequest) => AdvisorViewer | null;
  readonly locale: (req: FastifyRequest) => Locale;
  /** The shell, drawn around the page (read-only: the rail, the business's name, the needs-you count). */
  readonly page: (req: FastifyRequest, o: { readonly title: string; readonly active: string; readonly bodyHtml: string }) => string;
  /** The advisor's pool, read-only at the server; null: this installation cannot answer yet. */
  readonly db: Db | null;
  /** The model that words the facts; null: this installation cannot answer yet. */
  readonly model: AdvisorModel | null;
  /**
   * A4 — the workspace's day's allowance, asked before a question reaches the model: true when it is used up (the
   * same rule as every other model call, `allowanceUsed`). An answer, never a pool.
   */
  readonly allowanceUsed: (businessId: string) => Promise<boolean>;
  /**
   * H3 (jury fix, 0258) — what is left of Copilot's own allowance today, for the line under each answer. Null: not read
   * (the line is then left out, never guessed).
   */
  readonly allowance?: (businessId: string) => Promise<{ readonly left: number; readonly cap: number } | null>;
  /**
   * H5 (jury fix) — Help's guides, asked when the records' catalogue knows no such question: "how do I…" goes to the
   * same Copilot as "who is waiting". The guides' own lines only (src/advisor/help.ts); null: nothing in the guides.
   */
  readonly help?: (question: string, locale: Locale, from: string | null) => Promise<{ readonly answer: AdvisorAnswer | null; readonly spent: AdvisorSpent } | null>;
  /** A4 — what a question used of the model, recorded on the workspace's ledger. One write, of usage only; never throws. */
  readonly spent: (businessId: string, spent: AdvisorSpent) => Promise<void>;
  /** 0130 — each person's own history (src/advisor/memory.ts); null: this installation keeps none. */
  readonly memory: AdvisorMemory | null;
  /** The provider that words the answers, as the privacy page names it, in the reader's language. */
  readonly processor: (locale: Locale) => string;
  /** Who words the answers, recorded on each kept turn. */
  readonly provider: { readonly name: string; readonly model: string } | null;
  /** The shell's notice: set for the next page, then the redirect; and read on the page it lands on. */
  readonly flashTo: (reply: FastifyReply, path: string, key: MessageKey, params?: Record<string, string>) => FastifyReply;
  readonly takeFlash: (req: FastifyRequest, reply: FastifyReply) => Flash | null;
};

/** What the page shows of a person's history, when they keep it. */
export type HistoryView = {
  /** The conversation this page continues: its turns, oldest first. */
  readonly turns?: readonly (KeptTurn & { readonly askedAt: Date })[];
  /** The conversation a question posted here continues; absent: a new one. */
  readonly threadId?: string | null;
  /** Their other conversations, newest first. */
  readonly earlier?: readonly ThreadRow[];
  /** The opt-in card, after an answer (D6): the provider it names. */
  readonly card?: { readonly processor: string } | null;
  /** A conversation the key cannot open (D8). */
  readonly unreadable?: boolean;
  /** The picture of the answer just given, for the newest of `turns`: a kept turn keeps its words, never a picture. */
  readonly picture?: Picture;
  /** H3 (jury fix) — what the answer just given cost, and what is left of Copilot's day: under that answer only. */
  readonly cost?: Cost | null;
  readonly flash?: Flash | null;
};

/** One line of the exchange, in the conversation page's own pieces: the owner's words, or the advisor's. */
const bubble = (who: 'owner' | 'advisor', inner: string, label: string, latest = false, after = ''): string =>
  `<div${latest ? ' id="latest"' : ''} class="msg ${who === 'owner' ? 'outbound' : 'inbound'}">
      <div dir="auto" class="bubble${who === 'advisor' ? ' adv' : ''}">${who === 'advisor' ? copilotOrb('is-small') : ''}${inner}</div>
      <div class="ts muted">${esc(label)}</div>${after}
    </div>`;
const words = (s: string): string => `<bdi>${esc(s)}</bdi>`;
const list = (lines: readonly string[]): string => `<ul class="adv-facts">${lines.map((l) => `<li><bdi>${esc(l)}</bdi></li>`).join('')}</ul>`;

const EXAMPLES: readonly MessageKey[] = ['advisor.example.1', 'advisor.example.2', 'advisor.example.3', 'advisor.example.4', 'advisor.example.5'];
/** The empty page's three cards: a question each, with its drawing. */
const STARTERS = [['advisor.example.1', 'chat-round-dots'], ['advisor.example.2', 'banknote'], ['advisor.example.3', 'restart']] as const satisfies readonly (readonly [MessageKey, string])[];

/** The answer, as the advisor says it. */
function answerHtml(locale: Locale, a: AdvisorAnswer): string {
  switch (a.kind) {
    case 'fact': {
      // H1 (jury fix) — the records the lines came from, each a link inside this workspace.
      const from = a.sources?.length ? `<p class="small muted ask-from">${esc(t(locale, 'inbox.tools.answerSources'))}: ${a.sources.map((s) =>
        `<a href="${esc(s.href)}"><bdi>${esc(s.label)}</bdi></a>`).join(' · ')}</p>` : '';
      return factHtml(locale, a) + from;
    }
    case 'opinion':
      return `<p class="adv-label">${esc(t(locale, 'advisor.opinion.label'))}</p>${a.phrased || a.lines.length === 0
        ? `<p>${words(a.text)}</p>` : `<p>${words(t(locale, 'advisor.opinion.unchecked'))}</p>${list(a.lines)}`}${a.based.length
        ? `<p class="small muted">${words(t(locale, 'advisor.opinion.based', { list: a.based.join(' · ') }))}</p>` : ''}`;
    case 'unknown':
      return `<p>${words(a.text)}</p>${list(EXAMPLES.map((k) => t(locale, k)))}`;
    default:
      return `<p>${words(a.text)}</p>`;
  }
}

/** A fact answer: the sentence (or "From your records:"), then its lines or its picture. */
function factHtml(locale: Locale, a: Extract<AdvisorAnswer, { kind: 'fact' }>): string {
  // A picture of the same facts (the owner, 2026-11-26): the sentence, then the picture, its words one press away.
  if (a.picture) return `<p>${words(a.phrased ? a.text : t(locale, 'advisor.fallback.head'))}</p>${pictureHtml(locale, a.picture, list(a.lines))}`;
  return a.phrased ? `<p>${words(a.text)}</p>${a.lines.length?`<details class="ask-sources"><summary>${esc(t(locale,'assistantAsk.sources'))}</summary>${list(a.lines)}</details>`:''}` : `<p>${words(t(locale, 'advisor.fallback.head'))}</p>${list(a.lines)}`;
}

/** A door's label as kept: a catalogue key of this build, or nothing (a key a later build retired). */
const isKey = (k: string): k is MessageKey => Object.prototype.hasOwnProperty.call(messages.en, k);

/** A kept turn, as the answer it was. */
const asAnswer = (k: KeptTurn): AdvisorAnswer => {
  const door = k.door && isKey(k.door.label) ? { href: k.door.href, label: k.door.label } : undefined;
  switch (k.kind) {
    case 'fact': return { kind: 'fact', text: k.text, lines: k.lines, phrased: k.phrased, ...(door ? { door } : {}) };
    case 'opinion': return { kind: 'opinion', text: k.text, lines: k.lines, phrased: k.phrased, based: k.based };
    case 'none': return { kind: 'none', text: k.text, ...(door ? { door } : {}) };
    default: return { kind: k.kind, text: k.text };
  }
};

/** One exchange: the owner's words, the advisor's answer, and the door that shows the same thing. */
const exchangeHtml = (locale: Locale, asked: string, answer: AdvisorAnswer, latest: boolean, cost: Cost | null = null): string => {
  const door = `${'door' in answer && answer.door ? `<div class="doors">${deeper(answer.door.href, t(locale, answer.door.label))}</div>` : ''}${cost ? costLine(locale, cost) : ''}`;
  return `${bubble('owner', words(asked), t(locale, 'advisor.you'))}${bubble('advisor', answerHtml(locale, answer), t(locale, 'nav.advisor'), latest, door)}`;
};

/** D6 — the card, after an answer: two buttons of equal weight, and where to read what is kept. */
const consentCard = (locale: Locale, processor: string): string =>
  `<section class="adv-consent" aria-labelledby="adv-consent-h">
      <h2 id="adv-consent-h">${esc(t(locale, 'advisor.memory.title'))}</h2>
      <p>${esc(t(locale, 'advisor.memory.ask'))}</p>
      <p class="small muted">${esc(t(locale, 'advisor.memory.what', { processor }))} ${esc(t(locale, 'advisor.memory.off'))}</p>
      <form method="post" action="/app/advisor/consent" class="choices">
        <button class="btn" type="submit" name="choice" value="allow">${esc(t(locale, 'advisor.memory.allow'))}</button>
        <button class="btn" type="submit" name="choice" value="notnow">${esc(t(locale, 'advisor.memory.notNow'))}</button>
      </form>
      <div class="doors">${deeper('/privacy#advisor', t(locale, 'advisor.memory.more'))}</div>
    </section>`;

/** Their other conversations, on a page of their own: each opened, or deleted (asked once); newest first. */
export function renderEarlier(locale: Locale, rows: readonly ThreadRow[], flash: Flash | null = null): string {
  return `${back('/app/assistant/ask', t(locale, 'nav.advisor'))}
    <h1 class="page">${esc(t(locale, 'advisor.thread.earlier'))}</h1>
    ${flashBanner(flash)}
    ${rows.length === 0 ? stateBlock('empty', { emoji: 'empty.copilot', heading: t(locale, 'state.advisor.h'), body: t(locale, 'state.advisor.p'), nextHtml: stateNext('/app/assistant/ask', t(locale, 'state.advisor.next')) }) : `<ul class="rows adv-earlier">${rows.map((r) => `<li class="row lines">
        <a href="/app/assistant/ask/${esc(r.id)}#latest"><bdi>${esc(r.title === '' ? show.date(locale, r.startedAt) : r.title ?? t(locale, 'advisor.thread.unreadable'))}</bdi></a>
        <span class="caption muted">${esc(show.date(locale, r.lastTurnAt))}</span>
        <form method="post" action="/app/advisor/c/${esc(r.id)}/delete" class="inline">
          <button class="btn" type="submit" onclick="return confirm(this.dataset.confirm)"
            data-confirm="${esc(t(locale, 'advisor.thread.deleteConfirm'))}">${esc(t(locale, 'advisor.thread.delete'))}</button></form>
      </li>`).join('')}</ul>`}`;
}

export function renderAdvisor(locale: Locale, exchange: { readonly asked: string; readonly answer: AdvisorAnswer } | null = null, history: HistoryView = {}): string {
  const name=t(locale,'assistantArea.ask'),turns=history.turns??[],thread=history.threadId??null;
  const atRest=exchange===null&&turns.length===0&&!history.unreadable;
  const earlier=(history.earlier??[]).filter(r=>r.id!==thread);
  const question=exchange?.answer.kind==='failed'?exchange.asked:'';
  const business=businessName();
  return `<div class="ask-page"><h1 class="page ask-title">${copilotMark(28, 'cm')}<span>${esc(name)}</span></h1>${business ? `<p class="ask-business"><bdi>${esc(business)}</bdi></p>` : ''}${flashBanner(history.flash??null)}
    <div class="ask-workspace">${threadsDrawer(locale,earlier)}<div class="ask-conversation">
    ${/* The owner, 2026-11-30: an empty Copilot page shows the seal, faded, in its middle, and under it three cards side by
       side, each a question Copilot answers in one tap (this page only, not the side panel); the box sits at the foot. */''}${atRest?`<div class="cp-start"><div class="cp-seal" aria-hidden="true">${markDetail(120,null)}</div>
      <div class="ask-cards">${STARTERS.map(([k,icon])=>`<form method="post" action="/app/advisor"><input type="hidden" name="q" value="${esc(t(locale,k))}"><input type="hidden" name="known" value="${esc(k)}"><button class="ask-card" type="submit">${solarSvg('ac-ic',icon,22)}<span>${esc(t(locale,k))}</span></button></form>`).join('')}</div></div>`:''}
    <div class="timeline ask-line">${history.unreadable?bubble('advisor',`<p>${words(t(locale,'advisor.thread.unreadable'))}</p>`,name,exchange===null):''}
      ${turns.map((k,i)=>{const newest=exchange===null&&i===turns.length-1,a=asAnswer(k);return exchangeHtml(locale,k.question,newest&&history.picture&&a.kind==='fact'?{...a,picture:history.picture}:a,newest,newest?history.cost??null:null);}).join('')}
      ${exchange===null?'':exchangeHtml(locale,exchange.asked,exchange.answer,true,history.cost??null)}
      ${history.card&&exchange!==null?consentCard(locale,history.card.processor):''}
    </div>
    <form method="post" action="/app/advisor" class="ask-form"><label class="sr" for="advisor-q">${esc(t(locale,'advisor.label'))}</label>
      <div class="cp-composer"><span class="cp-orbit" aria-hidden="true"><span class="cp-glow"></span><span class="cp-ring"></span></span><textarea id="advisor-q" name="q" rows="3" dir="auto" maxlength="${ADVISOR_MAX}" required placeholder="${esc(t(locale,atRest?'assistantAsk.placeholder':'advisor.followUp'))}">${esc(question)}</textarea>
      ${askTools(locale)}${thread?`<input type="hidden" name="thread" value="${esc(thread)}">`:''}<button class="btn send cp-send" type="submit">${esc(t(locale,'advisor.ask'))}</button></div>
    </form></div></div></div>`;
}

/**
 * H5 (jury fix, approved pattern) — ONE Copilot, opened as a side panel from anywhere: the rail's character and Help's
 * "Ask a question" open this, over the page the reader is on (the shell's sheet, as Help's "?" opens). It is the same
 * Copilot as its page: the same conversation going on (D3), kept in the same history when the person keeps one, and
 * "Open the full page" carries on there. Without the page's script it is a page of its own.
 */
const unpictured = (a: AdvisorAnswer): AdvisorAnswer => { if (a.kind !== 'fact' || !a.picture) return a; const { picture: _p, ...rest } = a; return rest; };
export function renderCopilotSide(locale: Locale, exchange: { readonly asked: string; readonly answer: AdvisorAnswer } | null, history: HistoryView, from: string | null): string {
  const name = t(locale, 'assistantArea.ask'), turns = (history.turns ?? []).slice(-6), thread = history.threadId ?? null;
  const atRest = exchange === null && turns.length === 0 && !history.unreadable;
  const question = exchange?.answer.kind === 'failed' ? exchange.asked : '';
  const full = thread ? `/app/assistant/ask/${esc(thread)}#latest` : '/app/assistant/ask';
  const hidden = `<input type="hidden" name="panel" value="1">${from ? `<input type="hidden" name="from" value="${esc(from)}">` : ''}`;
  // The owner, 2026-12-10: the panel follows the Copilot page ("everything should be renewed and following what we already
  // worked on"): at rest, the faded seal; the page's glowing box at the foot. No suggestions here ("I don't want any
  // suggestions to be here"); the full page keeps its three cards. The way to the full page is one round button beside
  // the close button (the owner, 2026-12-10: "make it just a button"), named by its label.
  const starters = atRest ? `<div class="cp-side-start"><div class="cp-seal" aria-hidden="true">${markDetail(96, null)}</div></div>` : '';
  return `<div class="help cp-side" data-card-body><header class="cp-side-head"><h1 class="page">${copilotMark(22, 'cm')}<span>${esc(name)}</span></h1><a class="cp-full" href="${full}" title="${esc(t(locale, 'copilot.side.full'))}" aria-label="${esc(t(locale, 'copilot.side.full'))}">${solarSvg('xi', 'arrow-right-up', 20)}</a></header>
    ${flashBanner(history.flash ?? null)}${starters}
    <div class="timeline ask-line">${history.unreadable ? bubble('advisor', `<p>${words(t(locale, 'advisor.thread.unreadable'))}</p>`, name, exchange === null) : ''}
      ${turns.map((k, i) => { const newest = exchange === null && i === turns.length - 1; return exchangeHtml(locale, k.question, asAnswer(k), newest, newest ? history.cost ?? null : null); }).join('')}
      ${/* A picture is the full page's: in the panel the same facts are their lines. */''}${exchange === null ? '' : exchangeHtml(locale, exchange.asked, unpictured(exchange.answer), true, history.cost ?? null)}
      ${history.card && exchange !== null ? consentCard(locale, history.card.processor) : ''}
    </div>
    <form method="post" action="/app/advisor" class="cp-side-form" data-card-form>${hidden}${thread ? `<input type="hidden" name="thread" value="${esc(thread)}">` : ''}
      <label class="sr" for="cp-side-q">${esc(t(locale, 'advisor.label'))}</label>
      <div class="cp-composer"><span class="cp-orbit" aria-hidden="true"><span class="cp-glow"></span><span class="cp-ring"></span></span><textarea id="cp-side-q" name="q" rows="2" dir="auto" maxlength="${ADVISOR_MAX}" required placeholder="${esc(t(locale, atRest ? 'assistantAsk.placeholder' : 'advisor.followUp'))}">${esc(question)}</textarea>
      ${askTools(locale)}<button class="btn send cp-send" type="submit">${esc(t(locale, 'advisor.ask'))}</button></div>
    </form></div>`;
}

/**
 * The owner, 2026-11-30: the conversations live in a side panel of their own that the reader opens and closes — no
 * links above the page's middle. Closed, it is one button at the page's edge; open, it lists a new conversation, the
 * earlier ones, all of them, and (rule 104) this person's Copilot history, which is reached from here.
 */
function threadsDrawer(locale: Locale, earlier: readonly ThreadRow[]): string {
  const label = t(locale, 'advisor.thread.earlier');
  return `<details class="ask-threads"><summary title="${esc(label)}">${solarSvg('at-ic','history',22)}<span class="sr">${esc(label)}</span></summary>
    <nav class="ask-history" aria-label="${esc(label)}"><a class="at-new" href="/app/assistant/ask?new=1">${esc(t(locale,'advisor.thread.new'))}</a>${earlier.length?`<h2>${esc(label)}</h2><ul>${earlier.slice(0,12).map(r=>`<li><a href="/app/assistant/ask/${esc(r.id)}#latest"><bdi>${esc(r.title===''?show.date(locale,r.startedAt):r.title??t(locale,'advisor.thread.unreadable'))}</bdi></a></li>`).join('')}</ul>`:''}<a href="/app/assistant/ask/history">${esc(t(locale,'assistantAsk.history'))}</a><a href="/app/settings/personal/advisor-history">${esc(t(locale,'advisor.history.title'))}</a></nav>
  </details>`;
}

/**
 * The advisor's two routes, and nothing else: the page, and a question asked on it. Both send anyone not
 * signed in to sign in. The question is cut to the box's length and answered from read-only reads.
 */
export function advisorRoutes(app: FastifyInstance, io: AdvisorIO): void {
  const moved=(to:(req:FastifyRequest)=>string)=>(req:FastifyRequest,reply:FastifyReply)=>{
    if(!io.viewer(req))return reply.redirect('/login');
    const query=new URLSearchParams(req.url.split('?')[1]??'').toString();
    return reply.redirect(to(req)+(query?'?'+query:''),302);
  };
  app.get('/app/advisor',{logLevel:'warn'},moved(()=>'/app/assistant/ask'));
  app.get('/app/advisor/earlier',{logLevel:'warn'},moved(()=>'/app/assistant/ask/history'));
  app.get('/app/advisor/c/:id',{logLevel:'warn'},moved(req=>'/app/assistant/ask/'+encodeURIComponent((req.params as {id:string}).id)));

  // H5 — `side`: the same Copilot drawn as the side panel (the page the panel is lifted from), with the page it was opened over.
  const draw = (req: FastifyRequest, reply: FastifyReply, exchange: Parameters<typeof renderAdvisor>[1], history: HistoryView = {},
    side: { readonly from: string | null } | null = null) => {
    const locale = io.locale(req);
    const h = { ...history, flash: io.takeFlash(req, reply) };
    return reply.type('text/html; charset=utf-8').send(io.page(req, {
      title: t(locale, 'nav.advisor'), active: 'advisor',
      bodyHtml: side ? renderCopilotSide(locale, exchange ?? null, h, side.from) : renderAdvisor(locale, exchange, h),
    }));
  };
  const OFF: MemoryState = { workspaceOn: false, consent: null, since: null, keep: false, ask: false, keyProblem: null, person: false };
  const stateOf = async (v: AdvisorViewer, now: Date): Promise<MemoryState> =>
    io.memory ? io.memory.state(v.businessId, v.viewerId, now).catch(() => OFF) : OFF;
  const earlierOf = async (v: AdvisorViewer, s: MemoryState): Promise<readonly ThreadRow[]> =>
    io.memory && s.person ? io.memory.threads(v.businessId, v.viewerId).catch(() => []) : [];

  /** The page before a question: the conversation still going on, if one is kept (D3), else the page at rest. */
  const atRest = async (req: FastifyRequest, reply: FastifyReply, viewer: AdvisorViewer, fresh: boolean, side: { readonly from: string | null } | null = null) => {
    const now = new Date();
    const state = await stateOf(viewer, now);
    const earlier = await earlierOf(viewer, state);
    // D3: the conversation goes on until four hours of quiet, or "New conversation".
    const current = io.memory && state.keep && !fresh ? await io.memory.current(viewer.businessId, viewer.viewerId, now).catch(() => null) : null;
    const opened = current && io.memory ? await io.memory.open(viewer.businessId, viewer.viewerId, current) : null;
    if (opened && opened !== 'unreadable') return draw(req, reply, null, { turns: opened.turns, threadId: opened.id, earlier }, side);
    return draw(req, reply, null, { earlier, ...(opened === 'unreadable' ? { unreadable: true } : {}) }, side);
  };

  // H5 — the side panel: the conversation going on, and the box. Registered before `/:id`, which would take "panel".
  app.get('/app/assistant/ask/panel', { logLevel: 'warn' }, async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    return atRest(req, reply, viewer, false, { from: pageFrom((req.query as Record<string, unknown> | undefined)?.['from']) });
  });

  // Quiet: the question is the owner's own words, and the request log would keep them.
  app.get('/app/assistant/ask', { logLevel: 'warn' }, async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    return atRest(req, reply, viewer, (req.query as { new?: unknown } | undefined)?.new !== undefined);
  });

  // Their earlier conversations, on a page of their own (the redesign): opened, or deleted, from here.
  app.get('/app/assistant/ask/history', { logLevel: 'warn' }, async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    const locale = io.locale(req);
    const rows = await earlierOf(viewer, await stateOf(viewer, new Date()));
    return reply.type('text/html; charset=utf-8').send(io.page(req, {
      title: t(locale, 'advisor.thread.earlier'), active: 'advisor', bodyHtml: renderEarlier(locale, rows, io.takeFlash(req, reply)),
    }));
  });

  // One of their own conversations, opened; asking here continues it. Anyone else's is not found (D2).
  app.get('/app/assistant/ask/:id', { logLevel: 'warn' }, async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    if (!io.memory) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const opened = await io.memory.open(viewer.businessId, viewer.viewerId, id);
    if (opened === null) return reply.callNotFound();
    const state = await stateOf(viewer, new Date());
    const earlier = await earlierOf(viewer, state);
    if (opened === 'unreadable') return draw(req, reply, null, { unreadable: true, earlier, threadId: null });
    return draw(req, reply, null, { turns: opened.turns, threadId: state.keep ? opened.id : null, earlier });
  });

  app.post('/app/advisor', { logLevel: 'warn' }, async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    const body = (req.body ?? {}) as { q?: unknown; thread?: unknown; known?: unknown; panel?: unknown; from?: unknown };
    const q = String(body.q ?? '').trim().slice(0, ADVISOR_MAX);
    const now = new Date();
    const side = body.panel === '1' ? { from: pageFrom(body.from) } : null;
    if (q === '') return atRest(req, reply, viewer, false, side);
    const locale = io.locale(req);
    const state = await stateOf(viewer, now);
    const memory = io.memory && state.keep ? io.memory : null;
    // The conversation it continues: the one the form names (theirs, or row security finds none), else none.
    const said = typeof body.thread === 'string' ? body.thread : '';
    const earlierTurns = memory && said ? await memory.context(viewer.businessId, viewer.viewerId, said).catch(() => []) : [];
    // A4 — today's allowance first: used up, the model is not asked, and the owner is told why (the re-read's words).
    // A failed read of it asks nothing either: "could not look that up".
    // H2 (jury fix, DESK-36) — a starting question (its card names it, or it is typed in its very words) is answered from
    // the records alone: no model, no allowance asked, nothing spent, and an answer even where no model answers.
    const knownKey = typeof body.known === 'string' && Object.prototype.hasOwnProperty.call(KNOWN_QUESTIONS, body.known) ? body.known : null;
    const known = knownKey ? KNOWN_QUESTIONS[knownKey]! : knownQuestion(q);
    // Rule 189 — the page Copilot was opened over: the side panel names it; asked on Copilot's own page, it is that page.
    const here: Here | null = side ? hereOf(side.from) : { kind: 'copilot', id: null };
    const able = io.db !== null && io.model !== null;
    const held = able && !known ? await io.allowanceUsed(viewer.businessId).then((u) => (u ? 'used' as const : null), () => 'unread' as const) : null;
    const asked = known && io.db
      ? await answerFromRecords({ db: io.db, businessId: viewer.businessId, viewerId: viewer.viewerId, locale, now }, known).catch(() => null)
      : able && held === null
      ? await answerFollowUp({ db: io.db!, model: io.model!, businessId: viewer.businessId, viewerId: viewer.viewerId, locale, now, here }, q, earlierTurns)
        .catch(() => null)
      : null;
    // H5 — a question the records' catalogue does not know is asked of Help's guides: one Copilot for both.
    const guided = asked && asked.answer.kind === 'unknown' && io.help ? await io.help(q, locale, side?.from ?? null).catch(() => null) : null;
    const answered = asked && guided ? { ...asked, answer: guided.answer ?? asked.answer, spent: {
      llmCalls: asked.spent.llmCalls + guided.spent.llmCalls, inputTokens: asked.spent.inputTokens + guided.spent.inputTokens,
      outputTokens: asked.spent.outputTokens + guided.spent.outputTokens, cachedInputTokens: asked.spent.cachedInputTokens + guided.spent.cachedInputTokens } } : asked;
    if (answered && answered.spent.llmCalls > 0) await io.spent(viewer.businessId, answered.spent);
    // H3 — what this answer used, and what is left of Copilot's day (read after it was written down).
    const left = answered && io.allowance ? await io.allowance(viewer.businessId).catch(() => null) : null;
    const cost = answered && left ? { calls: answered.spent.llmCalls, left: left.left, cap: left.cap } : null;
    const answer: AdvisorAnswer = answered?.answer
      ?? { kind: 'failed', text: t(locale, !able && !known ? 'advisor.unavailable' : held === 'used' ? 'advisor.allowanceUsed' : 'advisor.failed') };
    if (memory && answered) {
      const a = answered.answer;
      const thread = await memory.keep(viewer.businessId, viewer.viewerId, said || null, {
        question: q, entry: answered.entry, params: answered.params, kind: a.kind, text: a.text,
        lines: 'lines' in a ? a.lines : [], based: a.kind === 'opinion' ? a.based : [],
        phrased: 'phrased' in a ? a.phrased : false,
        door: 'door' in a && a.door ? { href: a.door.href, label: a.door.label } : null,
        subjects: answered.subjects, provider: io.provider?.name ?? null, model: io.provider?.model ?? null,
      }, now);
      const opened = thread ? await memory.open(viewer.businessId, viewer.viewerId, thread) : null;
      if (opened && opened !== 'unreadable') {
        return draw(req, reply, null, { turns: opened.turns, threadId: opened.id, earlier: await earlierOf(viewer, state), cost,
          ...(a.kind === 'fact' && a.picture ? { picture: a.picture } : {}) }, side);
      }
    }
    return draw(req, reply, { asked: q, answer }, {
      earlier: await earlierOf(viewer, state), cost,
      card: state.ask ? { processor: io.processor(locale) } : null,
    }, side);
  });

  // D6 — the card's two answers. "Allow" keeps what is asked from now on; nothing before it is kept.
  app.post('/app/advisor/consent', { logLevel: 'warn' }, async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    if (!io.memory) return reply.redirect('/app/assistant/ask');
    const choice = String((req.body as { choice?: unknown } | undefined)?.choice ?? '');
    if (choice !== 'allow' && choice !== 'notnow') return reply.redirect('/app/assistant/ask');
    const state = await stateOf(viewer, new Date());
    if (!state.workspaceOn || !state.person || state.keyProblem) return io.flashTo(reply, '/app/assistant/ask', 'advisor.flash.failed');
    const r = await io.memory.consent(viewer.businessId, viewer.viewerId, choice === 'allow' ? 'granted' : 'refused', io.locale(req));
    return io.flashTo(reply, '/app/assistant/ask', r === 'ok' ? (choice === 'allow' ? 'advisor.flash.on' : 'advisor.flash.notNow') : 'advisor.flash.failed');
  });

  // One conversation of their own, deleted from Nomi's database (asked once, in the page).
  app.post('/app/advisor/c/:id/delete', { logLevel: 'warn' }, async (req, reply) => {
    const viewer = io.viewer(req);
    if (!viewer) return reply.redirect('/login');
    if (!io.memory) return reply.redirect('/app/assistant/ask');
    const id = (req.params as { id: string }).id;
    const r = await io.memory.forget(viewer.businessId, viewer.viewerId, viewer.viewerId, id);
    return io.flashTo(reply, '/app/assistant/ask/history', r === 'ok' ? 'advisor.flash.threadDeleted' : 'advisor.flash.failed');
  });
}
