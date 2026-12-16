import { recipientNamed } from '../../core/legal/recipients.js';
import { createHash } from 'node:crypto';
import { t } from './say.js';
import { TERMS_KEYS } from '../../core/legal/terms.js';
import { DEFAULT_PROCESSOR, HOSTING, processorLabel, providerLineKey, type Processor } from '../../core/legal/processors.js';
import { formatLifetime } from '../../core/owner/i18n/format.js';
import { COOKIES } from './thirdParty.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { publicFrame, esc, publicTop, PUBLIC_TOP_CSS } from './layout.js';
import { OPERATOR, operatorNamed } from '../../core/legal/operator.js';
import { BOOKS_RETENTION } from '../../core/legal/booksRetention.js';

/** G1 — the version of the terms a sign-up agrees to: their English words, digested (src/core/legal/terms.ts). */
export const TERMS_VERSION: string = createHash('sha256')
  .update(TERMS_KEYS.map((k) => t('en', k)).join('\n'))
  .digest('hex').slice(0, 12);

/**
 * The two pages a stranger may read without writing to anyone: what is kept
 * about the people who write to a business through this product, and how they
 * have it removed.
 *
 * Meta reads both before an app may leave development mode — Instagram
 * messages are delivered only to a published app — and a buyer may follow them
 * from a Page. They are built to the unsubscribe page's rules (no script, no
 * stylesheet, no font; the same tokens as everything else) with one
 * difference: they are INDEXABLE. A privacy page nobody can find is not one.
 *
 * The contact address is the installation's (`LEGAL_CONTACT_EMAIL`). Absent,
 * the page does not go blank where an address should be: it says to write to
 * the business from the account you used, which is always true here and is
 * the way most people will ask anyway.
 *
 * What these pages promise, `docs/product/LEGAL.md` says how the operator keeps.
 */

/**
 * Phase 9 (V1-058, V1-066, V1-073) — each page opens like the site: the mark
 * and the name, leading to the site (`home`), and the language switch, which
 * returns to the same page (`path`).
 */
const SHELL = (locale: Locale, title: string, body: string, home: string, path: string, css: string = PUBLIC_TOP_CSS): string =>
  publicFrame({ locale, title: `${title} · Nomi`, mainClass:'legal', body: `${publicTop(locale, home, path)}<article class="legal-copy">${withContents(locale, body)}</article>`, extraCss: css + LEGAL_READING_CSS });

/** A page with at least this many sections opens them with a list of contents. */
const CONTENTS_FROM = 4;

/**
 * UI correction Block 8 (F42) — every section heading can be linked to, and a long page lists its sections first.
 * The legal text itself is untouched: each `<h2>` is left as written; one with an id of its own is linked to it, any other
 * to an empty mark just before it (`part-N`, the same in every language), and the list, built from those same headings, is placed before the first.
 */
function withContents(locale: Locale, body: string): string {
  let n = 0;
  const parts: { id: string; label: string }[] = [];
  const out = body.replace(/<h2( id="([^"]+)")?>([\s\S]*?)<\/h2>/g, (whole, _attr: string | undefined, own: string | undefined, inner: string) => {
    n += 1;
    const id = own ?? `part-${n}`;
    parts.push({ id, label: inner.replace(/<[^>]*>/g, '') });
    // The heading itself is left exactly as written; one without an id of its own is reached by the mark before it.
    return own ? whole : `<span class="part" id="${id}"></span>${whole}`;
  });
  if (parts.length < CONTENTS_FROM) return out;
  const list = `<nav class="legal-toc" aria-labelledby="legal-toc-title"><p class="legal-toc-title" id="legal-toc-title">${esc(t(locale, 'legal.contents'))}</p>`
    + `<ol>${parts.map((p) => `<li><a href="#${p.id}">${p.label}</a></li>`).join('')}</ol></nav>`;
  const first = parts[0]!.id;
  const at = Math.min(...[out.indexOf(`<span class="part" id="${first}"`), out.indexOf(`<h2 id="${first}"`)].filter((i) => i >= 0));
  return `${out.slice(0, at)}${list}${out.slice(at)}`;
}

const LEGAL_READING_CSS=`
  main.legal{max-width:var(--measure-prose);padding-block:var(--space-24) var(--space-48);}
  .legal-copy{padding-top:var(--space-24);}
  .legal-copy h1{font-weight:700;line-height:var(--line-height-tight);letter-spacing:var(--tracking-tight);margin-bottom:var(--space-32);}
  .legal-copy h2{padding-top:var(--space-24);border-top:1px solid var(--color-border);margin-top:var(--space-48);}
  .legal-copy p,.legal-copy li{font-size:var(--font-size-base);line-height:1.8;}
  .legal-copy a{color:var(--color-accent);}
  .legal-copy .updated{font-size:var(--font-size-small);}
  .legal-copy h2,.legal-copy .part{scroll-margin-top:var(--space-16);}
  .legal-copy .part{display:block;}
  .legal-toc{margin:var(--space-32) 0 0;padding:var(--space-16) var(--space-16) var(--space-8);border:1px solid var(--color-border);border-radius:var(--radius-card);background:var(--color-surface);}
  .legal-toc-title{margin:0 0 var(--space-4);font-size:var(--font-size-small);font-weight:600;color:var(--color-ink);}
  .legal-toc ol{margin:0;padding-inline-start:var(--space-24);}
  .legal-copy .legal-toc li{margin:0;font-size:var(--font-size-small);line-height:1.4;color:var(--color-ink-secondary);}
  .legal-toc a{display:inline-flex;align-items:center;min-height:44px;min-width:44px;padding-block:var(--space-12);box-sizing:border-box;color:var(--color-ink);}
  @media (min-width: 40rem){.legal-toc ol{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:var(--space-32);padding-inline-start:var(--space-24);}.legal-toc ol > li{margin-inline-start:var(--space-8);}}
`;

/** A sentence from the catalogue with one placeholder made a link — the rest escaped. */
const withLink = (l: Locale, key: string, param: string, href: string, label: string): string =>
  esc(t(l, key as Parameters<typeof t>[1], { [param]: '\u0000' })).replace('\u0000', `<a href="${esc(href)}">${esc(label)}</a>`);

/**
 * WHO RUNS NOMI, AT THE TOP OF EVERY LEGAL PAGE (the owner's decision at the Phase 4 gate, 2026-10-14). Until the
 * company exists, "we" on these pages names a company that does not, and real buyers' names, numbers and messages
 * pass through Nomi in the pilot: so each page says, first, that a person runs it — named — and that "we" means
 * them; the contact section below carries the address. Absent (`OPERATOR_PERSON` unset), nothing is said here.
 */
const whoRuns = (l: Locale, person: string | null): string =>
  person ? `<p class="who-runs">${esc(t(l, 'legal.operator.person', { person }))}</p>` : '';

/**
 * How to reach us. The address, with the language's own full stop (V1-062).
 * `business`: the line for a person who wrote to a business — the privacy page's
 * (V1-059); the deletion page's only where there is no address, since its first
 * step already says it (public-missed-22); never the terms', which are the
 * business's own (V1-064). A page with neither has no section at all.
 */
const contact = (l: Locale, email: string | null, business: boolean): string => {
  const write = email ? `<p>${withLink(l, 'legal.contact.write', 'email', `mailto:${email}`, email)}</p>` : '';
  const ask = business ? `<p>${esc(t(l, 'legal.contact.same'))}</p>` : '';
  return write || ask ? `
  <h2>${esc(t(l, 'legal.contact.title'))}</h2>
  ${write}
  ${ask}` : '';
};

/**
 * When the page last changed. Each page keeps its own date: a date that moved
 * with no change to a page would read as a change to it. The privacy and
 * deletion pages changed together until the advisor's history (2026-10-07),
 * which changed the privacy page and the terms and left the deletion page as
 * it was.
 */
const updated = (l: Locale, key: 'legal.updated' | 'legal.updated.privacy' | 'legal.updated.terms' | 'legal.updated.deletion' | 'legal.updated.refunds' = 'legal.updated'): string =>
  `<p class="updated">${esc(t(l, key))}</p>`;

/**
 * Everything the legal pages must state about where a buyer's words go. Passed
 * in, never written down here: the privacy page named a processor this
 * installation had stopped using, and said "Nobody else" underneath it.
 *
 * The advisor's history (2026-10-07, docs/architecture/ADVISOR-MEMORY.md §9) adds three,
 * each optional so a composition that does not know them yet says the safe thing:
 *   transcriber     the speech-to-text service, named in the "who" list only
 *                   when one is configured (`transcriberProcessor`); absent or
 *                   null, none is named, because none runs;
 *   botCheck        the sign-up bot check (BOT_CHECK_WIDGET's name), named in
 *                   the "who" list and the cookie section only when configured;
 *   advisorHistory  whether this installation can keep advisor conversations.
 *                   ABSENT MEANS YES: the page then describes the history. A
 *                   page that describes a keeping that may not happen is a
 *                   smaller wrong than keeping something the page does not
 *                   describe, and nothing may be kept before the page says so.
 *                   `false` (no working ADVISOR_KEY: nothing is kept) leaves the
 *                   advisor's line as it was and draws no history section.
 */
export type LegalFacts = {
  readonly processor: Processor;
  /** 0166 — the fallback provider, while failing over to it is switched on: named, because a reply may go there. */
  readonly fallback?: Processor | null;
  readonly hosting: Processor;
  readonly transcriber?: Processor | null;
  readonly botCheck?: Processor | null;
  readonly advisorHistory?: boolean;
  /** S7 — Nomi's Telegram bot is on here: Telegram carries those buyers' messages, and is named. */
  readonly telegram?: boolean;
  /** 0215 — businesses here can connect their own TikTok account: TikTok carries those direct messages, and is named. */
  readonly tiktok?: boolean;
  /** Rule 201 — businesses here can connect their own TikTok Shop: TikTok carries those chats, and is named. */
  readonly tiktokShop?: boolean;
  /**
   * MAIL (D18, 2026-10-30) — the dedicated sender (Resend or Postmark) carrying Nomi's own mail here, by name:
   * named in the "who" list, and in the business section in place of Google. Absent, Google carries it.
   */
  readonly mailSender?: string | null;
  /** D18 (2026-11-06) — Stripe bills the business here: named in the business section, where the card goes. */
  readonly stripe?: boolean;
  /** D18 (2026-11-06) — phone alerts are on here: the browsers' push services carry them, and are named. */
  readonly webPush?: boolean;
};

/**
 * 0166 — every part of Nomi that asks a model fails over, not only the replies: while failing over is on, each sentence
 * that names where words go names both companies.
 */
const processorsOf = (l: Locale, facts: Pick<LegalFacts, 'processor' | 'fallback'>): string => facts.fallback
  ? t(l, 'legal.privacy.processorOrFallback', { processor: processorLabel(facts.processor, l), fallback: processorLabel(facts.fallback, l), primary: facts.processor.name })
  : processorLabel(facts.processor, l);

/** What each named company keeps, for those this build can say it of; empty when none. */
const whatEachKeeps = (l: Locale, facts: Pick<LegalFacts, 'processor' | 'fallback'>): string =>
  [facts.processor, ...(facts.fallback ? [facts.fallback] : [])]
    .flatMap((p) => { const line = providerLineKey(p); return line ? [t(l, line, { provider: p.name })] : []; })
    .join(l === 'zh' ? '' : ' ');

/**
 * §9.3 — the sentence that names where an advisor question goes, with the line
 * that says what that provider keeps. This batch has ONE provider (`LLM_*`), so
 * `{processors}` is that one, named as the "who" list names it.
 *
 * A provider this build has no line for (Anthropic until its terms are checked,
 * or a host it cannot name) gets none: the sentence is said up to its own end
 * and stops there, with the language's full stop where the colon was, so it
 * neither ends on a dangling colon nor claims anything about what that provider
 * keeps. Every locale's sentence ends in a colon and `{providerLines}`, which
 * privacy-advisor-cookies.test.ts holds, so the cut is always the same cut.
 */
function advisorProviders(l: Locale, facts: Pick<LegalFacts, 'processor' | 'fallback'>): string {
  const processors = processorsOf(l, facts);
  const lines = whatEachKeeps(l, facts);
  if (lines) return t(l, 'legal.privacy.advisor.providers', { processors, providerLines: lines });
  const said = t(l, 'legal.privacy.advisor.providers', { processors, providerLines: '\u0000' });
  return said.replace(/\s*[:：]\s*\u0000$/u, l === 'zh' ? '。' : '.').replace('\u0000', '');
}

/**
 * §9.4 — the cookies, drawn from the registry the code is checked against
 * (thirdParty.ts `COOKIES`), so the page cannot list a cookie the code does not
 * set or miss one it does. Cookies with the same purpose and lifetime share a
 * row, as the three connection cookies do. Each name is its own left-to-right
 * island, so an Arabic row keeps "yf_oauth، yf_meta" in order.
 */
function cookieTable(l: Locale): string {
  const rows: { names: string[]; purpose: (typeof COOKIES)[number]['purpose']; life: number }[] = [];
  for (const c of COOKIES) {
    const same = rows.find((r) => r.purpose === c.purpose && r.life === c.lifetimeSec);
    if (same) same.names.push(c.name); else rows.push({ names: [c.name], purpose: c.purpose, life: c.lifetimeSec });
  }
  const comma = l === 'zh' ? '、' : l === 'ar' ? '، ' : ', ';
  return `<table class="cookies"><thead><tr><th scope="col">${esc(t(l, 'legal.privacy.cookies.name'))}</th><th scope="col">${esc(t(l, 'legal.privacy.cookies.purpose'))}</th><th scope="col">${esc(t(l, 'legal.privacy.cookies.lifetime'))}</th></tr></thead><tbody>${
    rows.map((r) => `<tr><td>${r.names.map((n) => `<code dir="ltr">${esc(n)}</code>`).join(comma)}</td><td>${esc(t(l, r.purpose))}</td><td><bdi>${esc(formatLifetime(l, r.life))}</bdi></td></tr>`).join('')
  }</tbody></table>`;
}

/**
 * The cookie table's rules: the page's tokens, a rule under each row, nothing wider than the page. Words are never
 * broken (Block 8, F42: "How long it lasts" read "Ho w lon g it last s" at 390): only a cookie's own name may wrap.
 * Below 40rem each cookie is a block, its three values labelled with the table's own headings — drawn by the
 * stylesheet, so the table's markup and words are unchanged and a screen reader still hears the table.
 */
const cssText = (s: string): string => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/</g, '\\3c ')}"`;
const privacyCss = (l: Locale): string => {
  const label = (n: number, key: 'name' | 'purpose' | 'lifetime') => {
    const text = cssText(t(l, `legal.privacy.cookies.${key}`));
    return `  table.cookies td:nth-child(${n})::before { content:${text}; content:${text} / ""; }\n`;
  };
  return `${PUBLIC_TOP_CSS}
  table.cookies { border-collapse:collapse; margin:0 0 var(--space-12); color:var(--color-ink-secondary); }
  table.cookies th, table.cookies td { text-align:start; vertical-align:top; padding-block:var(--space-8); padding-inline:0 var(--space-12);
    border-bottom:1px solid var(--color-border); overflow-wrap:break-word; hyphens:manual; }
  table.cookies th { color:var(--color-ink); font-weight:600; }
  table.cookies code { font-size:var(--font-size-small); overflow-wrap:anywhere; }
  table.cookies td:nth-child(3) { white-space:nowrap; }
  @media (max-width: 40rem) {
    table.cookies, table.cookies tbody, table.cookies tr, table.cookies td { display:block; }
    table.cookies thead { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
    table.cookies tr { padding-block:var(--space-12); border-bottom:1px solid var(--color-border); }
    table.cookies td { border:0; padding:0 0 var(--space-8); }
    table.cookies td::before { display:block; font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink); }
${label(1, 'name')}${label(2, 'purpose')}${label(3, 'lifetime')}  }
`;
};

/**
 * The cookie policy as a page of its own (docs/PRE-LAUNCH.md item 5): the privacy page's own cookie section, word
 * for word, at its own address, so a "cookie policy" link has somewhere to go. The one table, from the one
 * registry: the two pages cannot differ. It is part of the privacy page, so it carries that page's date.
 */
export function renderCookies(l: Locale, email: string | null, facts: LegalFacts, home = '/site', person: string | null = null): string {
  return SHELL(l, t(l, 'legal.privacy.cookies.title'), `
    <h1>${esc(t(l, 'legal.privacy.cookies.title'))}</h1>
    ${whoRuns(l, person)}
    <p>${esc(t(l, 'legal.privacy.cookies.body'))}</p>
    ${cookieTable(l)}
    ${facts.botCheck ? `<p>${esc(t(l, 'legal.privacy.cookies.botCheck', { provider: processorLabel(facts.botCheck, l) }))}</p>` : ''}
    <p class="solo"><a href="/privacy">${esc(t(l, 'legal.privacyLink'))}</a> · <a href="/terms">${esc(t(l, 'legal.termsLink'))}</a></p>
    ${contact(l, email, false)}
    ${updated(l, 'legal.updated.privacy')}`, home, '/cookies', privacyCss(l));
}

export function renderPrivacy(l: Locale, email: string | null, facts: LegalFacts, home = '/site', person: string | null = null): string {
  const history = facts.advisorHistory !== false;
  const section = (title: string, body: string): string =>
    `<h2>${esc(t(l, title as Parameters<typeof t>[1]))}</h2><p>${esc(t(l, body as Parameters<typeof t>[1]))}</p>`;
  // public-missed-15 — the deletion page by its own name, and a link wherever it is named.
  const toDeletion = (title: string, body: string): string =>
    `<h2>${esc(t(l, title as Parameters<typeof t>[1]))}</h2><p>${withLink(l, body, 'deletion', '/data-deletion', t(l, 'legal.deletion.title'))}</p>`;
  return SHELL(l, t(l, 'legal.privacy.title'), `
    <h1>${esc(t(l, 'legal.privacy.title'))}</h1>
    ${whoRuns(l, person)}
    <p>${esc(t(l, 'legal.privacy.intro'))}</p>
    <!-- Who the person writing in is actually talking to. High on the page rather than
         buried in the processor list below, because it is the first thing a
         person wants to know and the last thing they should have to hunt
         for. It says "may be sent without a person reviewing them" because
         whether they are is the business's own autonomy setting — stating it
         as always or never would be wrong for half the businesses here. -->
    <p>${esc(t(l, 'legal.privacy.ai'))}</p>
    ${section('legal.privacy.kept.title', 'legal.privacy.kept.body')}
    ${/* w4-public-01 — since 0123 an Instagram or Messenger customer's profile photo is kept
         (client_faces, src/worker/faces.ts): its own line, so the list above stays the owner's words. */ ''}
    <p>${esc(t(l, 'legal.privacy.kept.photo'))}</p>
    ${/* S7 — the chat page: what it keeps, and its one cookie. */ ''}<p>${esc(t(l, 'legal.privacy.kept.chat'))}</p>
    ${section('legal.privacy.why.title', 'legal.privacy.why.body')}
    <h2>${esc(t(l, 'legal.privacy.who.title'))}</h2>
    <p>${esc(t(l, 'legal.privacy.who.body'))}</p>
    <ul>
      <li>${esc(t(l, 'legal.privacy.who.meta'))}</li>
      ${facts.telegram ? `<li>${esc(t(l, 'legal.privacy.who.telegram'))}</li>` : ''}
      ${facts.tiktok ? `<li>${esc(t(l, 'legal.privacy.who.tiktok'))}</li>` : ''}
      ${facts.tiktokShop ? `<li>${esc(t(l, 'legal.privacy.who.tiktok_shop'))}</li>` : ''}
      <li>${esc(t(l, 'legal.privacy.who.ai', { processor: processorLabel(facts.processor, l) }))}</li>
      ${facts.fallback ? `<li>${esc(t(l, 'legal.privacy.who.aiFallback', { processor: processorLabel(facts.fallback, l), primary: facts.processor.name }))}</li>` : ''}
      ${/* The advisor batch (2026-10-06) — the advisor's answers are phrased by the same provider: said before it goes live.
           The advisor's history (2026-10-07) — and Nomi keeps those conversations for whoever allows it: said here, told below. */ ''}<li>${esc(t(l, 'legal.privacy.who.advisor', { processor: processorsOf(l, facts) }))}${
        history ? `${l === 'zh' ? '' : ' '}${esc(t(l, 'legal.privacy.who.advisorKept'))}` : ''}</li>
      ${/* §9.3 — the transcriber, only when one is configured: a voice message's sound goes there. */
        facts.transcriber ? `<li>${esc(t(l, 'legal.privacy.who.transcriber', { transcriber: processorLabel(facts.transcriber, l) }))}</li>` : ''}
      <li>${esc(t(l, 'legal.privacy.who.hosting', { hosting: processorLabel(facts.hosting, l) }))}</li>
      <li>${esc(t(l, 'legal.privacy.who.mail'))}</li>
      ${facts.mailSender ? `<li>${esc(t(l, 'legal.privacy.who.httpsMail', { sender: facts.mailSender }))}</li>` : ''}
      ${/* §9.3 — the sign-up bot check, only when one is configured: it sees the sign-up page, never a message. */
        facts.botCheck ? `<li>${esc(t(l, 'legal.privacy.who.botCheck', { botCheck: processorLabel(facts.botCheck, l) }))}</li>` : ''}
    </ul>
    <p>${esc(t(l, 'legal.privacy.who.nobody'))}</p>
    ${toDeletion('legal.privacy.howLong.title', 'legal.privacy.howLong.body')}
    ${/* A6 — a customer named in a business's books (an invoice made out to them) is in its statutory record. */ ''}<p>${esc(t(l, 'legal.privacy.howLong.books'))}</p>
    ${toDeletion('legal.privacy.choices.title', 'legal.privacy.choices.body')}
    ${/* §9.3 — THE ADVISOR'S HISTORY, before anything is kept: what, on what basis, where the question goes
         and what that provider keeps, who reads it (nobody), and what a customer's deletion reaches. */
      history ? `<h2 id="advisor">${esc(t(l, 'legal.privacy.advisor.title'))}</h2>
    <p>${esc(t(l, 'legal.privacy.advisor.what'))}</p>
    <p>${esc(t(l, 'legal.privacy.advisor.basis'))}</p>
    <p>${esc(advisorProviders(l, facts))}</p>
    <p>${esc(t(l, 'legal.privacy.advisor.nobody'))}</p>
    <p>${esc(t(l, 'legal.privacy.advisor.customers'))}</p>` : ''}
    ${/* D5 (the data-protection audit, 2026-10-12) — the people who use Nomi at a business: what is kept about them,
         why, who receives it (Nomi's own mail is Google's, checked in production), how long, and how to export and
         delete it. The bot check is named only where one runs, as in the list above. */ ''}<h2 id="business">${esc(t(l, 'legal.privacy.owner.title'))}</h2>
    <p>${esc(t(l, 'legal.privacy.owner.what'))}</p>
    <p>${esc(t(l, 'legal.privacy.owner.staff'))}</p>
    <p>${esc(t(l, 'legal.privacy.owner.why'))}</p>
    ${/* Phase 1 (0148) — the sign-up's abuse check, the fingerprint named as one. */ ''}<p id="signup-check">${esc(t(l, 'legal.privacy.owner.signupCheck'))}</p>
    ${/* Homepage V9 (0253) — the site's invitation request: what it keeps, for how long, and the bot check on it too. */ ''}<p id="site-request">${esc(t(l, 'legal.privacy.owner.siteRequest'))}${
      facts.botCheck ? `${l === 'zh' ? '' : ' '}${esc(t(l, 'legal.privacy.owner.siteRequestCheck', { botCheck: processorLabel(facts.botCheck, l) }))}` : ''}</p>
    <p>${esc(t(l, 'legal.privacy.owner.who', { sender: facts.mailSender ?? 'Google', processor: processorsOf(l, facts), hosting: processorLabel(facts.hosting, l) }))}${
      facts.botCheck ? `${l === 'zh' ? '' : ' '}${esc(t(l, 'legal.privacy.owner.botCheck', { botCheck: processorLabel(facts.botCheck, l) }))}` : ''}${
      /* D18 (2026-11-06) — Stripe and the push services, each only where this installation runs it (recipients.ts). */
      facts.stripe ? `${l === 'zh' ? '' : ' '}${esc(t(l, 'legal.privacy.owner.stripe'))}` : ''}${
      facts.webPush ? `${l === 'zh' ? '' : ' '}${esc(t(l, 'legal.privacy.owner.webPush'))}` : ''}${
      l === 'zh' ? '' : ' '}${esc(t(l, 'legal.privacy.who.nobody'))}</p>
    <p>${esc(t(l, 'legal.privacy.owner.howLong'))}${l === 'zh' ? '' : ' '}${esc(t(l, 'legal.privacy.owner.howLongBooks'))}</p>
    <p>${esc(t(l, 'legal.privacy.owner.export', { data: t(l, 'settingsArea.data') }))}</p>
    ${/* J5 (DESIGN-48) — the pages by the names the Settings menu draws today, not "Who works here". */ ''}<p>${esc(t(l, 'legal.privacy.owner.delete', { data: t(l, 'settingsArea.data'), people: t(l, 'settingsArea.team') }))}</p>
    ${/* A6 (PHASE-5.md §6) — THE BOOKS, before they are switched on for anyone: what they hold and who sees them, the
         shop's own Odoo they read from and write to (D18 names it), the provider that reads a paper the owner asks it
         to (D6, the same provider as the replies), and what closure keeps, for how long, why, and that the owner
         leaves with their copy (0172, 0205). Google Sheets, Xero and QuickBooks are not named: D18 holds them off. */ ''}<h2 id="books">${esc(t(l, 'legal.privacy.books.title'))}</h2>
    <p>${esc(t(l, 'legal.privacy.books.what'))}</p>
    <p>${esc(t(l, 'legal.privacy.books.odoo'))}</p>
    ${/* Rule 202 — the shop's own Yonyou and Kingdee: each line shows only once recipients.ts names it (D18). */ ''}${(['yonyou', 'kingdee'] as const).filter((r) => recipientNamed(r)).map((r) => `<p>${esc(t(l, `legal.privacy.books.${r}`))}</p>`).join('')}
    <p>${esc(t(l, 'legal.privacy.books.reader', { processor: processorsOf(l, facts) }))}</p>
    <p>${esc(t(l, 'legal.privacy.books.kept'))}</p>
    ${/* 0218 — how long, by country: the page's copy of books_retention (src/core/legal/booksRetention.ts). */ ''}<p>${esc(t(l, 'legal.privacy.books.years.lead'))}</p>
    <ul>${BOOKS_RETENTION.map((r) => `<li>${esc(t(l, r.key))}</li>`).join('')}</ul>
    <p>${esc(t(l, 'legal.privacy.books.history'))}</p>
    ${/* §9.4 — D7: every cookie is strictly necessary, so there is no banner; the list is the code's own. */ ''}<h2 id="cookies">${esc(t(l, 'legal.privacy.cookies.title'))}</h2>
    <p>${esc(t(l, 'legal.privacy.cookies.body'))}</p>
    ${cookieTable(l)}
    ${facts.botCheck ? `<p>${esc(t(l, 'legal.privacy.cookies.botCheck', { provider: processorLabel(facts.botCheck, l) }))}</p>` : ''}
    <p class="solo"><a href="/data-deletion">${esc(t(l, 'legal.deletion.title'))}</a> · <a href="/terms">${esc(t(l, 'legal.termsLink'))}</a></p>
    ${contact(l, email, true)}
    ${updated(l, 'legal.updated.privacy')}`, home, '/privacy', privacyCss(l));
}

/**
 * The terms — for the BUSINESS that uses this product, which is who Meta's
 * "Terms of Service URL" is about. The people who write in are covered by the
 * privacy page, and the first paragraph says so.
 */
export function renderLegalTerms(l: Locale, email: string | null, home = '/site', person: string | null = null): string {
  const k = (key: string) => esc(t(l, key as Parameters<typeof t>[1]));
  const list = (keys: readonly string[]) => `<ul>${keys.map((x) => `<li>${k(x)}</li>`).join('')}</ul>`;
  return SHELL(l, t(l, 'legal.terms.title'), `
    <h1>${k('legal.terms.title')}</h1>
    ${whoRuns(l, person)}
    <p>${k('legal.terms.intro')}</p>
    <h2>${k('legal.terms.service.title')}</h2><p>${k('legal.terms.service.body')}</p>
    ${/* §9.5 — the advisor's history: what the business instructs Nomi, its processor, to keep. */ ''}<p>${k('legal.terms.service.advisor')}</p>
    <h2>${k('legal.terms.yours.title')}</h2>
    ${list(['legal.terms.yours.you0', 'legal.terms.yours.you1', 'legal.terms.yours.you2', 'legal.terms.yours.you3'])}
    <h2>${k('legal.terms.use.title')}</h2>
    ${list(['legal.terms.use.use1', 'legal.terms.use.use2', 'legal.terms.use.use3', 'legal.terms.use.use4'])}
    <p>${k('legal.terms.use.after')}</p>
    <h2>${k('legal.terms.ours.title')}</h2>
    ${list(['legal.terms.ours.we1', 'legal.terms.ours.we2', 'legal.terms.ours.we3', 'legal.terms.ours.we4'])}
    ${/* Jury fix J5 (STRAT-8) — Books: figures prepared for the owner to check, never filed, no tax advice. Governing
         law, the legal entity and a processing agreement wait on the company (docs/history/JURY-FIXES.md, blocked: company). */ ''}<h2 id="books">${k('legal.terms.books.title')}</h2><p>${k('legal.terms.books.body')}</p>
    <h2>${k('legal.terms.fees.title')}</h2><p>${k('legal.terms.fees.body')}</p>
    <h2>${k('legal.terms.liability.title')}</h2><p>${k('legal.terms.liability.body')}</p>
    <h2>${k('legal.terms.changes.title')}</h2><p>${k('legal.terms.changes.body')}</p>
    ${contact(l, email, false)}
    <p class="solo"><a href="/privacy">${k('legal.privacyLink')}</a></p>
    ${updated(l, 'legal.updated.terms')}`, home, '/terms');
}

/**
 * The refund terms (docs/PRE-LAUNCH.md item 5): what a business that pays for Nomi can expect when it cancels, part
 * of a month is used, Nomi fails, or it is charged by mistake. MONTHLY terms only — the only plan Nomi sells, and the
 * only one a workspace can be offered (core/billing/refunds.ts, 0134).
 *
 * `trialDays` is the self-serve trial (`self_serve_trial_days()`): the trial clause is drawn from it and left out
 * while none is set, so the page never promises a trial nobody is given. Who provides Nomi is named only once both
 * the name and the address are known (`OPERATOR`); until then, nothing stands in their place.
 */
export function renderRefunds(l: Locale, email: string | null, facts: { readonly trialDays: number | null }, home = '/site', person: string | null = null): string {
  const k = (key: string, params?: Record<string, string | number>) => esc(t(l, key as Parameters<typeof t>[1], params));
  const clause = (name: string, params?: Record<string, string | number>) =>
    `<h2>${k(`legal.refunds.${name}.title`)}</h2><p>${k(`legal.refunds.${name}.body`, params)}</p>`;
  return SHELL(l, t(l, 'legal.refunds.title'), `
    <h1>${k('legal.refunds.title')}</h1>
    ${whoRuns(l, person)}
    <p>${k('legal.refunds.intro')}</p>
    ${facts.trialDays ? clause('trial', { days: facts.trialDays }) : ''}
    ${clause('cancel', { billing: t(l, 'billing.title'), portal: t(l, 'billing.portal') })}
    ${clause('partial')}
    ${clause('fails')}
    ${clause('mistake')}
    <p>${k('legal.refunds.ask')}</p>
    ${contact(l, email, false)}
    ${operatorNamed() ? `<p>${k('legal.refunds.operator', { company: OPERATOR.name.trim(), address: OPERATOR.address.trim() })}</p>` : ''}
    <p class="solo"><a href="/terms">${k('legal.termsLink')}</a> · <a href="/privacy">${k('legal.privacyLink')}</a></p>
    ${updated(l, 'legal.updated.refunds')}`, home, '/refunds');
}

/**
 * CC-02a — what actually happens when a buyer asks, and nothing more.
 *
 * The page used to promise that "a person at the business" removes the
 * records by hand within 30 days and tells the buyer "on the same channel".
 * None of it was true: the business could not record the request, nothing
 * counted the days, and nothing told anyone. Every sentence here now names a
 * step the product or its operator performs:
 *
 *   HOW (0126, the owner's direction of 2026-10-04) — the customer asks the
 *   business, from the account they wrote from (or writes to the legal
 *   address, and the operator passes it on); the business deletes their data
 *   in Nomi, at once and for good (`erase_customer`); nothing writes to the
 *   customer by itself, and the page says so. There is NO FORM here, and the
 *   page says why: only the business knows which conversation is the
 *   asker's, and a form anyone could fill in could erase someone else.
 *   Closing a workspace erases everything in it (`close_workspace`).
 *
 *   WHAT IS DELETED and WHAT IS KEPT — the operator's contract, item by item,
 *   including the copies no deletion inside Nomi reaches (Meta's, the
 *   business's own mailbox, the service's backups).
 *
 * tests/parity/deletion-page.test.ts holds every one of these in all three
 * languages, and holds the old promises out.
 */
/** What the deletion page names by its configured name; a page drawn without them names the defaults. */
type DeletionFacts = Pick<LegalFacts, 'processor' | 'fallback' | 'hosting' | 'transcriber'>;
const DEFAULT_DELETION_FACTS: DeletionFacts = { processor: DEFAULT_PROCESSOR, hosting: HOSTING, transcriber: null };

export function renderDataDeletion(l: Locale, email: string | null, facts: DeletionFacts = DEFAULT_DELETION_FACTS, home = '/site', person: string | null = null): string {
  const k = (key: string) => esc(t(l, key as Parameters<typeof t>[1]));
  const list = (keys: readonly string[]) => keys.map((x) => `<li>${k(x)}</li>`).join('');
  // D6 (the data-protection audit, 2026-10-12) — the copies no deletion inside Nomi reaches, each by the name the
  // privacy page gives it: the language service with what its own terms say, the transcriber where one runs, the
  // host's logs, and our own mailbox where the page offers an address to write to.
  const gap = l === 'zh' ? '' : ' ';
  const line = whatEachKeeps(l, facts);
  const outside = [
    `${esc(t(l, 'legal.deletion.kept.processor', { processor: processorsOf(l, facts) }))}${
      line ? `${gap}${esc(line)}` : ''}`,
    ...(facts.transcriber ? [esc(t(l, 'legal.deletion.kept.transcriber', { transcriber: processorLabel(facts.transcriber, l) }))] : []),
    esc(t(l, 'legal.deletion.kept.logs', { hosting: processorLabel(facts.hosting, l) })),
    ...(email ? [k('legal.deletion.kept.mailbox')] : []),
  ].map((x) => `<li>${x}</li>`).join('');
  return SHELL(l, t(l, 'legal.deletion.title'), `
    <h1>${k('legal.deletion.title')}</h1>
    ${whoRuns(l, person)}
    <p>${k('legal.deletion.intro')}</p>
    <h2>${k('legal.deletion.how.title')}</h2>
    <ol>
      <li>${k('legal.deletion.step1')}</li>
      ${list(['legal.deletion.step2', 'legal.deletion.step3'])}
    </ol>
    ${/* V1-071 — the other way to ask is its own sentence, not a second route inside step 1. */
      email ? `<p>${k('legal.deletion.viaUs')}</p>` : ''}
    ${/* 0126 — why there is no form here, and what closing a workspace does. */ ''}<p>${k('legal.deletion.noForm')}</p>
    <p>${k('legal.deletion.closed')}</p>
    ${/* A6 — closing keeps one thing: the books the law requires (the list below). */ ''}<p>${k('legal.deletion.closedBooks')}</p>
    ${/* D4 (0147) — a request that waits is chased, never carried out by Nomi. */ ''}<p>${k('legal.deletion.chased')}</p>
    <h2>${k('legal.deletion.erased.title')}</h2>
    <ul>${list([
      // w4-public-02 — the photo, which the operator's buyer erasure erases (`client_faces: { do: 'erase' }`).
      'legal.deletion.erased.identity', 'legal.deletion.erased.photo', 'legal.deletion.erased.messages', 'legal.deletion.erased.prepared',
      'legal.deletion.erased.notes', 'legal.deletion.erased.conversations',
      // 0130 — the advisor's kept turns that name them, whole (erase-buyer's `advisor_turn_subjects`, `advisor_turns`).
      'legal.deletion.erased.advisor',
      // D13 (0142) — a question of theirs the business sent word for word in Practice.
      'legal.deletion.erased.practice',
    ])}</ul>
    <h2>${k('legal.deletion.kept.title')}</h2>
    <ul>${list([
      'legal.deletion.kept.orders', 'legal.deletion.kept.doNotContact', 'legal.deletion.kept.record',
      // A6 — a business's books keep what names them (an invoice made out to them), to the legal date.
      'legal.deletion.kept.books',
      'legal.deletion.kept.meta', 'legal.deletion.kept.elsewhere',
      // A6 — the copies in the shop's own systems (a downloaded workbook, its Odoo) are the shop's to delete.
      'legal.deletion.kept.booksCopies',
    ])}${outside}${list([
      'legal.deletion.kept.backups',
      // 0126 — a restore brings nobody back: tools/replay-erasures.mjs, docs/operations/BACKUP-RESTORE.md.
      'legal.deletion.kept.restored',
      // 0130 — the honest limit: a name in the business's own words, with no record behind it.
      'legal.deletion.kept.advisorUnlinked',
    ])}</ul>
    ${contact(l, email, !email)}
    <p class="solo"><a href="/privacy">${k('legal.privacyLink')}</a> · <a href="/terms">${k('legal.termsLink')}</a></p>
    ${updated(l, 'legal.updated.deletion')}`, home, '/data-deletion');
}
