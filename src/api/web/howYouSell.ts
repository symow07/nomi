import { PRODUCT_CATEGORIES, CATEGORY_CLAIMS, detectClaims } from '../../core/safety/claims.js';
import { sql } from 'kysely';
import { ORDER_STALE_DAYS_DEFAULT } from '../../core/commerce/orderState.js';
import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { SELLING_DEFAULTS, asksForCertifications } from '../../core/owner/sellingStyle.js';
import { incotermOptions, menuRow, menuGroup } from './settings.js';
import { MAX_PAYMENT_TERMS } from '../../core/commerce/terms.js';
import {
  questionsFor, keptElsewhereFor, linesFor, parseAnswer, nextQuestion, paysByTerms, isQuestion,
  PROMISES_OF, CERT_KEYS, MAX_TOLD, TOLD_QUESTIONS, certKind, promiseKind, promiseQuestionsFor,
  type PromiseQuestion, type Answer, type AnswerError, type KeptElsewhere, type Question, type SellingState,
} from '../../core/owner/howYouSell.js';
import {
  sellingFacts, loadProgress, loadSellingState, saveDraft, skipQuestion, applyLines, answeredIn,
  type Progress, type SellingFacts,
} from '../../db/howYouSell.js';
import { t, assistantName } from './say.js';
import { esc, back, deeper } from './layout.js';
import { flashBanner, type Flash } from './flash.js';
import { pageHead, setSection, setRow, saveForm, saveActs } from './settingsPage.js';
import * as show from './values.js';

/**
 * HS (0096) — "How you sell": the pages. One question a page, saved by its own
 * Save into the table that already holds the fact (jury fix D8: no separate
 * "check what will be saved" step; the step names where its answer is kept).
 * The hub lists the questions for her kind of business, a door to each, and the
 * facts kept on pages of their own (hours, words to avoid, certifications) as
 * values with "Change". Money and going live are the owner's (rule 11): every
 * route is `price_rules`.
 */

export const HS_BASE = '/app/business/selling';

export type HubView = {
  readonly facts: SellingFacts; readonly order: readonly Question[]; readonly progress: Progress;
  /** D8 — what is in force, for the facts kept on their own pages. Absent: those rows are not drawn. */
  readonly state?: SellingState;
};
export type QuestionView = HubView & { readonly q: Question; readonly state: SellingState };

/** D8 (S3) — each fact How you sell no longer asks, and its one home. */
export const KEPT_HOME: Readonly<Record<KeptElsewhere, string>> = {
  returns: '/app/settings/assistant/promises#returns',
  delivery: '/app/settings/assistant/promises#delivery',
  hours: '/app/settings/business/hours',
  words: '/app/settings/assistant/promises#words',
  certifications: '/app/settings/assistant/promises#certs',
};

const bidOf = (raw: string): BusinessId | null => { const b = parseBusinessId(raw); return b.ok ? b.value : null; };

export async function loadHub(db: Db, businessIdRaw: string): Promise<HubView | null> {
  const bid = bidOf(businessIdRaw);
  if (!bid) return null;
  return withTenantTx(db, bid, async (tx) => {
    const facts = await sellingFacts(tx, bid);
    return { facts, order: questionsFor(facts.profile, facts.pricesToOwner), progress: await loadProgress(tx, bid), state: await loadSellingState(tx, bid) };
  });
}

export async function loadQuestion(db: Db, businessIdRaw: string, q: Question): Promise<QuestionView | null> {
  const bid = bidOf(businessIdRaw);
  if (!bid) return null;
  return withTenantTx(db, bid, async (tx) => {
    const facts = await sellingFacts(tx, bid);
    const order = questionsFor(facts.profile, facts.pricesToOwner);
    if (!order.includes(q)) return null;
    return { facts, order, q, progress: await loadProgress(tx, bid), state: await loadSellingState(tx, bid) };
  });
}

export type AnswerOutcome =
  | { readonly kind: 'saved'; readonly next: Question | null; readonly held: boolean }
  | { readonly kind: 'invalid'; readonly errors: Readonly<Record<string, AnswerError>> }
  | { readonly kind: 'gone' };

/**
 * D8 — her answer, read and saved in one transaction: every line it would change is written to the table that
 * holds that fact, audited there (`applyLines`), and the answer is kept so the form shows it again. `held`: a word-
 * for-word answer that makes a promise she has not allowed; the claims guard keeps it from being sent, and the
 * question page says so.
 */
export async function submitAnswer(
  db: Db, businessIdRaw: string, q: Question, body: Record<string, unknown>, actor: string, locale: Locale,
): Promise<AnswerOutcome> {
  const bid = bidOf(businessIdRaw);
  if (!bid) return { kind: 'gone' };
  return withTenantTx(db, bid, async (tx) => {
    const facts = await sellingFacts(tx, bid);
    const order = questionsFor(facts.profile, facts.pricesToOwner);
    // D16 — the promise questions are answered on Promises and words, by the same write.
    if (!order.includes(q) && !(promiseQuestionsFor(facts.profile, facts.pricesToOwner) as readonly Question[]).includes(q)) return { kind: 'gone' as const };
    const r = parseAnswer(q, body, facts);
    if (!r.ok) return { kind: 'invalid' as const, errors: r.errors };
    const progress = await loadProgress(tx, bid);
    await saveDraft(tx, bid, q, r.answer, actor);
    const lines = linesFor(r.answer, await loadSellingState(tx, bid));
    const label = TOLD_QUESTIONS.has(q) ? t(locale, `hs.faq.${q}` as MessageKey) : '';
    await applyLines(tx, bid, q, lines, actor, { label, language: locale });
    const held = lines.some((l) => l.kind === 'told' && l.promises.some((p) => !p.allowed));
    const done = new Set([...answeredIn(progress), q]);
    return { kind: 'saved' as const, next: held ? null : nextQuestion(order, q, done), held };
  });
}

export async function skipAnswer(db: Db, businessIdRaw: string, q: Question, actor: string): Promise<{ readonly next: Question | null } | null> {
  const bid = bidOf(businessIdRaw);
  if (!bid) return null;
  return withTenantTx(db, bid, async (tx) => {
    const facts = await sellingFacts(tx, bid);
    const order = questionsFor(facts.profile, facts.pricesToOwner);
    if (!order.includes(q)) return null;
    await skipQuestion(tx, bid, q, actor);
    const done = new Set([...answeredIn(await loadProgress(tx, bid)), q]);
    return { next: nextQuestion(order, q, done) };
  });
}

export const questionOf = (raw: string): Question | null => (isQuestion(raw) ? raw : null);

/* ── rendering ─────────────────────────────────────────────────────────── */

const title = (l: Locale, q: Question, name: string) =>
  q === 'price' ? t(l, 'selling.quantityFirst.q', { name }) : t(l, `hs.q.${q}` as MessageKey, { name });

/**
 * Phase 9 — the hub: the back link at the top, as on the question pages; how
 * many of the questions are answered; the way in as the page's one filled
 * button, saying which question it opens.
 *
 * The fix wave (w4-business-assistant-22) — the questions are menu rows, like
 * every other screen under My business: each question, where it stands (its
 * value, the "done" colour once answered; a setting not answered yet is said
 * in plain words, never in the waiting colour), and the door.
 */
/**
 * The settings overhaul (rule 104) — How you sell in the one template: the title is the menu's, one line under it
 * (how the questions work is in the page's help), the questions as a list of doors (each question is a page of its
 * own, with its own Save and confirm), and `sections`: the terms and the sample policy, drawn by the caller only
 * where the workspace keeps export settings, with the page's one Save (settings.ts `sellingTermsSections`).
 */
export function renderHub(v: HubView, locale: Locale, flash: Flash | null, sections = ''): string {
  const name = assistantName(locale);
  const done = answeredIn(v.progress);
  const first = v.order.find((q) => !done.has(q)) ?? null;
  const stateOf = (q: Question) => v.progress[q]?.state ?? 'open';
  const rows = v.order.map((q) => {
    const s = stateOf(q);
    return menuRow({ href: `${HS_BASE}/${q}`, label: title(locale, q, name),
      value: t(locale, `hs.state.${s}` as MessageKey),
      ...(s === 'answered' ? { tone: 'ok' as const } : {}) });
  });
  // D8 (S3) — a fact with a home of its own is shown here as its value, with the page that changes it.
  // Jury fix D7 (SELLER-9) — factory certifications are listed for a factory, or where one is already on.
  const certsShown = (st: SellingState): boolean => asksForCertifications(v.facts.kind) || CERT_KEYS.some((c) => st.allowed.has(`${certKind(c)}:${c}`));
  const kept = v.state ? keptElsewhereFor(v.facts.profile, v.facts.pricesToOwner).filter((k) => k !== 'certifications' || certsShown(v.state!)).map((k) =>
    menuRow({ href: KEPT_HOME[k], label: keptLabel(locale, k), value: keptValue(locale, k, v.state!),
      desc: t(locale, 'hs.d8.kept.where', { page: keptPage(locale, k) }) })) : [];
  return `${pageHead(t(locale, 'settingsArea.selling'), t(locale, 'ws.selling.lede', { name }))}
    ${flashBanner(flash)}
    ${setSection({ id: 'questions', title: t(locale, 'hs.questions.title'), help: t(locale, 'hs.d8.help'), rows: [
      // D1, D8 (jury fixes) — no count: each row says its state; the way in names the question it opens.
      // One filled act a page: where the terms and the sample policy are sections here, that act is the page's Save.
      first ? `<form method="get" action="${HS_BASE}/${first}" class="hs-start"><button class="btn${sections ? '' : ' send'}" type="submit">${esc(
        done.size === 0 ? t(locale, 'hs.d8.begin') : t(locale, 'hs.d8.resume', { question: title(locale, first, name) }))}</button></form>`
      : `<p class="muted">${esc(t(locale, 'hs.allDone', { name }))}</p>`,
      menuGroup('questions', null, rows),
    ] })}
    ${kept.length ? setSection({ id: 'kept', title: t(locale, 'hs.d8.kept.title'), rows: [menuGroup('kept', null, kept)] }) : ''}
    ${sections}`;
}

const keptLabel = (l: Locale, k: KeptElsewhere): string =>
  k === 'returns' || k === 'delivery' ? t(l, `pr.d16.${k}` as MessageKey)
  : k === 'hours' ? t(l, 'settingsArea.hours') : k === 'words' ? t(l, 'settingsArea.words') : t(l, 'knowledge.cert.title');
const keptPage = (l: Locale, k: KeptElsewhere): string =>
  k === 'hours' ? t(l, 'settingsArea.hours') : t(l, 'settingsArea.promises');
function keptValue(l: Locale, k: KeptElsewhere, st: SellingState): string {
  if (k === 'returns' || k === 'delivery') {
    const on = (PROMISES_OF[k] ?? []).filter((c) => st.allowed.has(`${promiseKind(c)}:${c}`)).map((c) => t(l, `claim.${c}` as MessageKey));
    return on.length ? on.join(' · ') : st.told[k]?.trim() ? t(l, 'pr.d16.inWords') : t(l, 'hs.d8.kept.none');
  }
  if (k === 'hours') return st.workingHours?.trim() || t(l, 'hs.d8.kept.none');
  if (k === 'words') return st.words.size ? t(l, 'hs.d8.kept.words', { n: show.count(l, st.words.size) }) : t(l, 'hs.d8.kept.none');
  const held = CERT_KEYS.filter((c) => st.allowed.has(`${certKind(c)}:${c}`)).map((c) => t(l, `claim.${c}` as MessageKey));
  return held.length ? held.join(' · ') : t(l, 'hs.d8.kept.none');
}

/** D8 — where a question's answer is kept, said under its form. */
function homeLine(l: Locale, v: QuestionView, name: string): string {
  const q = v.q;
  const key: MessageKey | null = q === 'price' ? 'hs.d8.home.price' as MessageKey
    : q === 'minimum' ? 'hs.d8.home.minimum' as MessageKey
    : q === 'product_claims' ? 'hs.d8.home.claims' as MessageKey
    : q === 'payment' && paysByTerms(v.facts) ? 'hs.d8.home.terms' as MessageKey
    : TOLD_QUESTIONS.has(q) ? 'hs.d8.home.told' as MessageKey : null;
  if (!key) return '';
  const door = key === ('hs.d8.home.told' as MessageKey) ? deeper('/app/assistant/knowledge', t(l, 'assistantArea.knowledge'))
    : key === ('hs.d8.home.minimum' as MessageKey) ? deeper('/app/products', t(l, 'nav.products'))
    : key === ('hs.d8.home.terms' as MessageKey) ? deeper(`${HS_BASE}#terms`, t(l, 'settingsArea.selling')) : '';
  return `<p class="muted small hs-home">${esc(t(l, key, { name }))}</p>${door}`;
}

/** D8 — a word-for-word answer in force that promises what she has not allowed: said on its question, by name. */
function heldLine(l: Locale, v: QuestionView, name: string): string {
  const said = v.state.told[v.q];
  if (!said) return '';
  const off = [...new Map(detectClaims(said).map((c) => [`${c.kind}:${c.claimKey}`, c])).values()]
    .filter((c) => !v.state.allowed.has(`${c.kind}:${c.claimKey}`));
  return off.map((c) => `<p class="fwarn" role="note">${esc(t(l, 'hs.line.promiseNotAllowed', { name, claim: t(l, `claim.${c.claimKey}` as MessageKey) }))}</p>`).join('');
}

const errLine = (l: Locale, e: AnswerError | undefined): string => {
  if (!e) return '';
  const key: MessageKey = (e === 'payment_missing' || e === 'payment_too_long' || e === 'incoterm_invalid') ? `terms.flash.${e}` as MessageKey
    : (e === 'label_missing' || e === 'from_missing' || e === 'to_missing' || e === 'not_a_date' || e === 'ends_before_starts') ? `closures.flash.${e}` as MessageKey
    : `hs.error.${e}` as MessageKey;
  return `<p class="perr" role="alert">${esc(t(l, key))}</p>`;
};

/** What the form starts with: her draft, else what is in force. */
function startingAnswer(v: QuestionView): Answer | null {
  const kept = v.progress[v.q]?.answer;
  return kept && kept.q === v.q ? kept : null;
}

export function renderQuestion(
  v: QuestionView, locale: Locale, flash: Flash | null,
  errors: Readonly<Record<string, AnswerError>> = {}, typed: Record<string, unknown> | null = null,
): string {
  const name = assistantName(locale);
  const q = v.q;
  const kept = startingAnswer(v);
  const val = (field: string, fallback: string): string => esc(typed && typeof typed[field] === 'string' ? String(typed[field]) : fallback);
  const box = (fieldName: string, on: boolean, label: string) =>
    `<label class="pcheck"><input type="checkbox" name="${esc(fieldName)}"${on ? ' checked' : ''} /> <span>${esc(label)}</span></label>`;
  const radio = (fieldName: string, value: string, on: boolean, label: string, extra = '', required = false) =>
    `<label class="pcheck"><input type="radio" name="${esc(fieldName)}" value="${esc(value)}"${on ? ' checked' : ''}${required ? ' required' : ''} /> <span>${esc(label)}${extra}</span></label>`;
  const answeredHere = v.progress[q]?.state === 'answered';
  const toldBox = (fallback: string) => `<label class="fld"><span class="muted">${esc(t(locale, q === 'returns' || q === 'delivery' ? 'hs.told.optional' : 'hs.told'))}</span>
      <textarea name="told" rows="4" dir="auto" maxlength="${MAX_TOLD}">${val('told', fallback)}</textarea>${errLine(locale, errors['told'])}
      <span class="caption muted">${esc(t(locale, 'hs.told.hint', { name }))}</span></label>`;
  const toldNow = (kept && 'told' in kept ? kept.told : null) ?? v.state.told[q] ?? '';

  let fields = '';
  switch (q) {
    case 'price': {
      // Phase 9 (V1-412) — a question she has not answered starts with nothing
      // chosen: what is in force now is said in words, and Next asks for her
      // own choice. Her draft, or an answer she gave, is what the form keeps.
      const chosen: boolean | null = kept?.q === 'price' ? kept.quantityFirst
        : answeredHere ? v.state.quantityFirst : null;
      const usual = SELLING_DEFAULTS[v.facts.profile].quantityFirst;
      const mark = (yes: boolean) => usual === yes ? `<span class="muted small hs-usual">${esc(t(locale, `selling.usual.${v.facts.profile}` as MessageKey))}</span>` : '';
      fields = `${chosen === null ? `<p class="small hs-now">${esc(t(locale, v.state.quantityFirst ? 'hs.price.now.yes' : 'hs.price.now.no', { name }))}</p>` : ''}
        <fieldset class="choices hs-choices">${radio('quantityFirst', 'no', chosen === false, t(locale, 'selling.quantityFirst.no', { name }), mark(false), true)}${
        radio('quantityFirst', 'yes', chosen === true, t(locale, 'selling.quantityFirst.yes', { name }), mark(true), true)}</fieldset>
        ${errLine(locale, errors['quantityFirst'])}
        <p class="muted small hs-hint">${esc(t(locale, 'selling.quantityFirst.hint', { name }))}</p>`;
      break;
    }
    case 'minimum': {
      if (v.state.products.length === 0) {
        fields = `<p class="fwarn">${esc(t(locale, 'hs.minimum.noProducts'))}</p>${deeper('/app/products/add', t(locale, 'product.teach'))}`;
        break;
      }
      // Phase 9 — nothing chosen for her on a question she has not answered.
      const mode = kept?.q === 'minimum' ? kept.mode : answeredHere ? (v.facts.profile === 'bulk' ? 'depends' : 'none') : null;
      const qty = kept?.q === 'minimum' && kept.qty !== null ? String(kept.qty) : '';
      const withMin = v.state.products.filter((p) => p.moq !== null).length;
      fields = `<p class="small hs-now">${esc(withMin === 0 ? t(locale, 'hs.now.minimumNone')
          : t(locale, 'hs.now.minimum', { n: show.count(locale, withMin), total: show.count(locale, v.state.products.length) }))}</p>
        <div class="hs-min"><fieldset class="choices hs-choices">${radio('mode', 'none', mode === 'none', t(locale, 'hs.minimum.none'))}${
        radio('mode', 'same', mode === 'same', t(locale, 'hs.minimum.same'))}${
        radio('mode', 'depends', mode === 'depends', t(locale, 'hs.minimum.depends'))}</fieldset>${errLine(locale, errors['mode'])}
        <label class="fld hs-dep"><span class="muted">${esc(t(locale, 'hs.minimum.qty'))}</span>
          <input name="qty" inputmode="numeric" value="${val('qty', qty)}" />${errLine(locale, errors['qty'])}</label></div>
        <p class="muted small">${esc(t(locale, 'hs.d8.minimum.hint'))}</p>`;
      break;
    }
    case 'returns':
    case 'delivery': {
      const offered = (k: string) => kept && 'offers' in kept ? kept.offers.includes(k) : v.state.allowed.has(`${promiseKind(k)}:${k}`);
      fields = `<fieldset class="choices"><legend class="muted">${esc(t(locale, 'hs.offers', { name }))}</legend>${
        (PROMISES_OF[q] ?? []).map((k) => box(`offer:${k}`, offered(k), t(locale, `claim.${k}` as MessageKey))).join('')}</fieldset>
        ${toldBox(toldNow)}`;
      break;
    }
    case 'payment': {
      if (paysByTerms(v.facts)) {
        const terms = kept?.q === 'payment' && kept.terms ? kept.terms : v.state.terms;
        // Phase 9 — the terms page's own list and words (V1-537): no delivery
        // term first, each term with what it means, DDU only where it was chosen.
        const options = incotermOptions(locale, terms?.incoterm ?? null);
        fields = `<label class="fld"><span class="muted">${esc(t(locale, 'terms.payment.label'))}</span>
            <input name="payment" maxlength="${MAX_PAYMENT_TERMS}" placeholder="${esc(t(locale, 'terms.payment.placeholder'))}" value="${val('payment', terms?.payment ?? '')}" />${errLine(locale, errors['payment'])}</label>
          <label class="fld"><span class="muted">${esc(t(locale, 'terms.incoterm.label'))}</span>
            <select name="incoterm">${options}</select>${errLine(locale, errors['incoterm'])}
            <span class="muted">${esc(t(locale, 'terms.incoterm.hint', { name }))}</span></label>`;
      } else fields = toldBox(toldNow);
      break;
    }
    case 'product_claims': {
      // CK — what the shop sells, then which of its claims are true. Every
      // category's claims are on the page (no script); only the chosen one's
      // ticks are kept.
      const category = kept?.q === 'product_claims' ? kept.category : v.state.productCategory ?? null;
      const held = (k: string) => kept?.q === 'product_claims' ? kept.keys.includes(k) : v.state.allowed.has(`product_attribute:${k}`);
      fields = `<div class="hs-claims"><fieldset class="choices hs-choices">${PRODUCT_CATEGORIES.map((c) => radio('category', c, category === c, t(locale, `hs.category.${c}` as MessageKey))).join('')}</fieldset>
        ${errLine(locale, errors['category'])}
        ${(['cosmetics', 'apparel'] as const).map((c) => `<fieldset class="choices hs-dep hs-cat-${c}"><legend class="muted small">${esc(t(locale, `hs.category.${c}` as MessageKey))}</legend>${
          CATEGORY_CLAIMS[c].map((k) => box(`attr:${k}`, held(k), t(locale, `claim.${k}` as MessageKey))).join('')}</fieldset>`).join('')}</div>
        <p class="muted small">${esc(t(locale, 'hs.product_claims.hint', { name }))}</p>`;
      break;
    }
    case 'offered':
    case 'area':
    case 'duration':
    case 'next_step':
      fields = toldBox(toldNow);
      break;
  }
  const canAnswer = !(q === 'minimum' && v.state.products.length === 0);
  // Phase 9 — "one at a time" says which one; Next and Later sit side by side
  // in one row (Later posts to its own address and needs no choice).
  // D8 — no "question i of n": the step says where it stands and where its answer is kept.
  const stands = `<p class="muted hs-state">${esc(t(locale, `hs.state.${v.progress[q]?.state ?? 'open'}` as MessageKey))}</p>`;
  return `<div class="dhead hs-step">${back(HS_BASE, t(locale, 'hs.questions.title'))}<div class="hs-where">${stands}</div></div>
    <h1 class="page">${esc(title(locale, q, name))}</h1>
    ${flashBanner(flash)}
    <p class="lede">${esc(t(locale, `hs.lede.${q}` as MessageKey, { name }))}</p>
    ${heldLine(locale, v, name)}
    ${canAnswer ? `<form method="post" action="${HS_BASE}/${q}" class="pform">${fields}
      ${homeLine(locale, v, name)}
      <div class="acts hs-acts"><button class="btn send" type="submit">${esc(t(locale, 'hs.d8.save'))}</button>
        <button class="btn" type="submit" formaction="${HS_BASE}/${q}/skip" formnovalidate>${esc(t(locale, 'hs.skip'))}</button></div></form>`
      : `${fields}<form method="post" action="${HS_BASE}/${q}/skip" class="hs-later"><button class="btn" type="submit">${esc(t(locale, 'hs.skip'))}</button></form>`}`;
}

/* ── D16 — the promises, answered on Promises and words ──────────────────── */

export const PROMISES_SAVE = '/app/settings/assistant/promises/answers';

export type PromiseFormsView = {
  readonly asked: readonly PromiseQuestion[]; readonly state: SellingState; readonly progress: Progress;
};

/** What the promise forms need; null for a business that sells no goods (no promise is asked of it). */
export async function loadPromiseForms(db: Db, businessIdRaw: string): Promise<PromiseFormsView | null> {
  const bid = bidOf(businessIdRaw);
  if (!bid) return null;
  return withTenantTx(db, bid, async (tx) => {
    const facts = await sellingFacts(tx, bid);
    const asked = promiseQuestionsFor(facts.profile, facts.pricesToOwner);
    if (asked.length === 0) return null;
    return { asked, state: await loadSellingState(tx, bid), progress: await loadProgress(tx, bid) };
  });
}

/* ── Jury fix B12 (0256) — after how many days an order's stage is too old for the assistant to tell ───────────── */

/** Its own small page, a door away from Promises (which has no room for a field on a phone: settings-length). */
export const ORDERS_PAGE = '/app/settings/assistant/promises/orders';

/** The days an order's stage stays current: a whole number, 1 to 90 (the column's own check). */
export const ORDER_STALE_DAYS_RANGE = { min: 1, max: 90 } as const;

export async function loadOrderStaleDays(db: Db, businessIdRaw: string): Promise<number> {
  const bid = bidOf(businessIdRaw);
  if (!bid) return ORDER_STALE_DAYS_DEFAULT;
  return withTenantTx(db, bid, async (tx) =>
    (await sql<{ d: number }>`select order_stale_days as d from businesses where id = ${bid}`.execute(tx)).rows[0]?.d
      ?? ORDER_STALE_DAYS_DEFAULT);
}

/** A figure that is not a whole number from 1 to 90 is said, and nothing is saved. */
export async function saveOrderStaleDays(db: Db, businessIdRaw: string, raw: unknown): Promise<'saved' | 'bad_days' | 'gone'> {
  const bid = bidOf(businessIdRaw);
  if (!bid) return 'gone';
  const days = Number(String(raw ?? '').trim());
  if (String(raw ?? '').trim() === '' || !Number.isInteger(days)
    || days < ORDER_STALE_DAYS_RANGE.min || days > ORDER_STALE_DAYS_RANGE.max) return 'bad_days';
  await withTenantTx(db, bid, (tx) => sql`update businesses set order_stale_days = ${days} where id = ${bid}`.execute(tx));
  return 'saved';
}

/** The line on Promises: what is in force, and the door to change it. */
export function ordersDoor(locale: Locale, days: number): string {
  // One line, a door like "Teach … more": the notice box it replaced put Promises past three phone screens on CI.
  return `<div class="doors" id="orders">${deeper(ORDERS_PAGE, t(locale, 'pr.b12.door.link', { n: show.count(locale, days) }))}</div>`;
}

/** The page: one field and its Save. */
export function renderOrdersPage(locale: Locale, days: number, flash: Flash | null, isOwner = true): string {
  const { min, max } = ORDER_STALE_DAYS_RANGE;
  // Staff read what is in force; only the owner changes it (the route is the owner's alone).
  if (!isOwner) return `<div class="dhead">${back('/app/settings/assistant/promises', t(locale, 'settingsArea.promises'))}</div>
    ${pageHead(t(locale, 'pr.b12.orders'), t(locale, 'pr.b12.staleDays.hint', { name: assistantName(locale) }))}${flashBanner(flash)}
    <p class="set-help">${esc(t(locale, 'pr.b12.door', { n: show.count(locale, days) }))}</p>`;
  return `<div class="dhead">${back('/app/settings/assistant/promises', t(locale, 'settingsArea.promises'))}</div>
    ${pageHead(t(locale, 'pr.b12.orders'), t(locale, 'pr.b12.staleDays.hint', { name: assistantName(locale) }))}${flashBanner(flash)}
    ${saveForm(ORDERS_PAGE, `<section class="set-sec" id="orders"><div class="set-rows">${setRow(locale, {
      label: t(locale, 'pr.b12.staleDays'), forId: 'order-stale-days',
      control: `<input id="order-stale-days" name="order_stale_days" type="number" inputmode="numeric" min="${min}" max="${max}" step="1" required value="${esc(String(days))}" />`,
    })}</div></section>${saveActs(locale)}`)}`;
}

/**
 * Jury fix D16 (SELLER-32) — returns, refunds and warranty; delivery and free shipping: each a section of Promises
 * and words, its switches ("your assistant may say…") and the words customers receive, in ONE form with the page's one
 * Save. The answer goes through How you sell's own write (`submitAnswer`), question by question.
 */
export function renderPromiseForms(v: PromiseFormsView, locale: Locale): string {
  const name = assistantName(locale);
  const sections = v.asked.map((q) => {
    const kept = v.progress[q]?.answer;
    const draft = kept && kept.q === q && 'offers' in kept ? kept : null;
    const offered = (k: string): boolean => draft ? draft.offers.includes(k) : v.state.allowed.has(`${promiseKind(k)}:${k}`);
    const told = (draft ? draft.told : null) ?? v.state.told[q] ?? '';
    const said = v.state.told[q];
    const off = said ? [...new Map(detectClaims(said).map((c) => [`${c.kind}:${c.claimKey}`, c])).values()]
      .filter((c) => !v.state.allowed.has(`${c.kind}:${c.claimKey}`)) : [];
    const boxes = (PROMISES_OF[q] ?? []).map((k) => `<label class="pcheck"><input type="checkbox" name="offer:${k}"${offered(k) ? ' checked' : ''} /> <span>${esc(t(locale, `claim.${k}` as MessageKey))}</span></label>`).join('');
    return setSection({ id: q, title: t(locale, `pr.d16.${q}` as MessageKey), rows: `<fieldset class="choices pr-offers"><legend class="set-help">${esc(t(locale, 'hs.offers', { name }))}</legend>${boxes}</fieldset>
      <label class="fld pr-told"><span class="muted">${esc(t(locale, 'hs.told.optional'))}</span>
        <textarea name="told_${q}" rows="3" dir="auto" maxlength="${MAX_TOLD}">${esc(told)}</textarea>
        <span class="caption muted">${esc(t(locale, 'hs.told.hint', { name }))}</span></label>
      ${off.map((c) => `<p class="fwarn" role="note">${esc(t(locale, 'hs.line.promiseNotAllowed', { name, claim: t(locale, `claim.${c.claimKey}` as MessageKey) }))}</p>`).join('')}` });
  }).join('');
  return saveForm(PROMISES_SAVE, `${sections}${saveActs(locale)}`);
}

/** D16 — the one Save: each promise question's part of the form, through How you sell's write. */
export async function submitPromises(
  db: Db, businessIdRaw: string, body: Record<string, unknown>, actor: string, locale: Locale,
): Promise<'saved' | 'held' | 'too_long' | 'gone'> {
  const v = await loadPromiseForms(db, businessIdRaw);
  if (!v) return 'gone';
  let held = false;
  for (const q of v.asked) {
    const part: Record<string, unknown> = { told: body[`told_${q}`] ?? '' };
    for (const k of PROMISES_OF[q] ?? []) if (body[`offer:${k}`] !== undefined) part[`offer:${k}`] = body[`offer:${k}`];
    const r = await submitAnswer(db, businessIdRaw, q, part, actor, locale);
    if (r.kind === 'invalid') return 'too_long';
    if (r.kind === 'gone') return 'gone';
    held ||= r.held;
  }
  return held ? 'held' : 'saved';
}
