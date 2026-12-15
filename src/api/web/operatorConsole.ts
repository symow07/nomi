import { esc, publicFrame } from './layout.js';
import { OPERATOR_BASE, FLAG_WORDS, OUTCOME_WORDS, type Attention } from '../../core/ops/operatorConsole.js';
import type {
  OpWorkspace, OpSpend, OpError, OpFailedSend, OpChannel, OpQuiet, OpBackup, OpFlag, OpDoors, OpInvitation,
  OpConnectionAsk, OpSiteRequest, OpAuditRow,
} from '../../db/operatorConsole.js';
import type { CostSummary } from './operatorUsage.js';
import type { ProviderHealth } from '../../db/providerState.js';
import type { SchemaState } from '../../db/schemaVersion.js';

/**
 * Rule 195 — THE OPERATOR'S CONSOLE, drawn. One person's tool, not a workspace's page: it lives outside `/app`, has no
 * rail and no workspace in it, and reads in English (the operator's language; the five languages are the owners').
 * Every page is self-contained (`publicFrame`): no script, forms that post, nothing fetched. Render functions take
 * data and return a string; they never query.
 */

export type OpTab = 'overview' | 'workspaces' | 'money' | 'trouble' | 'doors' | 'installation' | 'log' | 'passkeys';
const TABS: readonly { readonly id: Exclude<OpTab, 'passkeys'>; readonly label: string; readonly href: string }[] = [
  { id: 'overview', label: 'Overview', href: OPERATOR_BASE },
  { id: 'workspaces', label: 'Workspaces', href: `${OPERATOR_BASE}/workspaces` },
  { id: 'money', label: 'Money', href: `${OPERATOR_BASE}/money` },
  { id: 'trouble', label: 'Trouble', href: `${OPERATOR_BASE}/trouble` },
  { id: 'doors', label: 'Doors', href: `${OPERATOR_BASE}/doors` },
  { id: 'installation', label: 'Installation', href: `${OPERATOR_BASE}/installation` },
  { id: 'log', label: 'Log', href: `${OPERATOR_BASE}/log` },
];

/** Fields first, then one row of buttons under them, so every card's buttons line up the same way. */
const btnRow = (inner: string): string => {
  const at = inner.indexOf('<button');
  return at < 0 ? inner : `${inner.slice(0, at)}<div class="op-btns">${inner.slice(at)}</div>`;
};

const OP_CSS = `
  main.op { max-width:var(--measure-column); padding:0 var(--space-16) var(--space-48); }
  .op-top { display:flex; align-items:center; gap:var(--space-16); padding:var(--space-16) 0; border-bottom:1px solid var(--color-border);
            position:sticky; top:0; background:var(--color-paper); z-index:2; }
  .op-brand { font-weight:700; letter-spacing:var(--tracking-tight); white-space:nowrap; text-decoration:none; color:var(--color-ink); }
  .op-brand small { font-weight:500; color:var(--color-ink-secondary); margin-inline-start:var(--space-4); }
  .op-tabs { display:flex; gap:var(--space-4); overflow-x:auto; flex:1; scrollbar-width:none; }
  .op-tabs a { padding:var(--space-8) var(--space-12); border-radius:var(--radius-chip); text-decoration:none; white-space:nowrap;
               color:var(--color-ink-secondary); font-size:var(--font-size-small); min-height:36px; display:inline-flex; align-items:center; }
  .op-tabs a:hover { color:var(--color-ink); background:var(--color-sand); }
  .op-tabs a[aria-current="page"] { color:var(--color-ink); background:var(--color-surface); box-shadow:var(--shadow-lift1); font-weight:600; }
  .op-who { display:flex; align-items:center; gap:var(--space-8); font-size:var(--font-size-small); color:var(--color-ink-secondary); white-space:nowrap; }
  .op-who form { margin:0; }
  .op-who a { color:var(--color-ink); min-height:36px; display:inline-flex; align-items:center; padding:0 var(--space-8); }
  .op-who a[aria-current="page"] { font-weight:600; }
  .op-who button, .op-link-btn { background:none; color:var(--color-ink); padding:var(--space-4) var(--space-8); min-height:36px;
                                 font-weight:500; text-decoration:underline; text-underline-offset:0.2em; }
  .op h1 { font-size:var(--font-size-display); margin:var(--space-32) 0 var(--space-4); }
  .op-crumb + h1 { margin-top:var(--space-8); }
  .op .lede { margin:0 0 var(--space-24); }
  .op h2 { font-size:var(--font-size-title); margin:var(--space-40) 0 var(--space-12); }
  .op-tiles { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:var(--space-12); margin:0 0 var(--space-8); }
  .op-tiles:has(> :nth-child(5):last-child) { grid-template-columns:repeat(5, minmax(0, 1fr)); }
  .op-tile { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-card); padding:var(--space-16);
             text-decoration:none; color:var(--color-ink); display:block; }
  a.op-tile:hover { box-shadow:var(--shadow-lift1); }
  .op-tile b { display:block; font-size:var(--font-size-display); line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight);
               font-variant-numeric:tabular-nums; margin-bottom:var(--space-4); }
  .op-tile span { color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .op-list { list-style:none; margin:0; padding:0; border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-surface); overflow:hidden; }
  .op-list li { margin:0; padding:var(--space-12) var(--space-16); border-top:1px solid var(--color-border); color:var(--color-ink);
                display:flex; gap:var(--space-12); align-items:center; }
  .op-list li:first-child { border-top:0; }
  .op-list li a { color:var(--color-ink); }
  .op-calm-mark { padding:var(--space-16); border:1px solid var(--color-ok-line); background:var(--color-ok-wash); border-radius:var(--radius-card); color:var(--color-ink); }
  .op-dot { inline-size:8px; block-size:8px; border-radius:var(--radius-chip); flex:none; background:var(--color-ink-secondary); }
  .op-dot.need { background:var(--color-warn); }
  .op-dot.warn { background:var(--color-warn-line); }
  .op-scroll { overflow-x:auto; border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-surface); }
  table.opt { border-collapse:collapse; inline-size:100%; font-size:var(--font-size-small); font-variant-numeric:tabular-nums; }
  .opt th { text-align:start; font-weight:600; color:var(--color-ink-secondary); padding:var(--space-8) var(--space-12);
            border-bottom:1px solid var(--color-border); white-space:nowrap; background:var(--color-paper); }
  .opt td { padding:var(--space-8) var(--space-12); border-bottom:1px solid var(--color-border); vertical-align:top; color:var(--color-ink); }
  .opt tr:last-child td { border-bottom:0; }
  .opt td.n, .opt th.n { text-align:end; white-space:nowrap; }
  .opt td a { color:var(--color-ink); font-weight:600; }
  .opt .sub { display:block; color:var(--color-ink-secondary); font-weight:400; }
  .opt td time { white-space:nowrap; }
  .op-crumb { margin:var(--space-24) 0 0; }
  @media (max-width: 720px) {
    .op-scroll:has(table.opt) { border:0; background:none; overflow:visible; }
    table.opt, .opt tbody { display:block; }
    .opt thead { display:none; }
    .opt tr { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:var(--space-8) var(--space-12); padding:var(--space-12) var(--space-16);
              margin-bottom:var(--space-8); background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-card); }
    .opt td { display:block; padding:0; border:0; }
    .opt td:first-child { grid-column:1 / -1; }
    .opt td.n { text-align:start; }
    .opt td[data-l]:not(:first-child)::before { content:attr(data-l); display:block; color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
    .opt td[data-l=""]::before { content:none; }
  }
  .op-empty { color:var(--color-ink-secondary); padding:var(--space-16); margin:0; }
  .chip { display:inline-flex; align-items:center; padding:2px var(--space-8); border-radius:var(--radius-chip); font-size:var(--font-size-caption);
          font-weight:600; white-space:nowrap; background:var(--color-sand); color:var(--color-ink); margin:0 var(--space-4) var(--space-4) 0; }
  .chip.ok { background:var(--color-ok-wash); color:var(--color-ok); }
  .chip.warn { background:var(--color-warn-wash); color:var(--color-ink); }
  .chip.needs { background:var(--color-needs-wash); color:var(--color-needs); }
  .chip.quiet { background:var(--color-quiet-wash); color:var(--color-quiet); }
  .op-bar { block-size:8px; border-radius:var(--radius-chip); background:var(--color-sand); overflow:hidden; margin:var(--space-8) 0 var(--space-4); }
  .op-bar i { display:block; block-size:100%; background:var(--color-ink); border-radius:var(--radius-chip); }
  .op-bar.warn i { background:var(--color-warn); }
  .op-bar.fail i { background:var(--color-warn); }
  .op-days { display:flex; align-items:flex-end; gap:var(--space-4); block-size:96px; padding:var(--space-12); border:1px solid var(--color-border);
             border-radius:var(--radius-card); background:var(--color-surface); }
  .op-days i { flex:1; background:var(--color-ink); border-radius:2px 2px 0 0; min-block-size:1px; }
  .op-days-foot { display:flex; justify-content:space-between; color:var(--color-ink-secondary); font-size:var(--font-size-caption); margin-top:var(--space-4); }
  .op-cards { display:grid; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr)); gap:var(--space-12); }
  .op-card { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-card); padding:var(--space-16);
             display:flex; flex-direction:column; }
  .op-card:only-child { max-inline-size:var(--measure-form); }
  .op .op-card .act { flex:1; align-content:space-between; padding-top:var(--space-4); }
  .op .op-card .act:not(:has(label)) { align-content:flex-end; }
  .op-card .op-bar + h3 { margin-top:var(--space-16); }
  .op-card h3 { margin:0 0 var(--space-4); font-size:var(--font-size-base); }
  .op-card p { margin:0 0 var(--space-12); font-size:var(--font-size-small); }
  .op-card.danger { border-color:var(--color-warn-line); }
  .op .act { display:flex; flex-wrap:wrap; gap:var(--space-12); align-items:flex-end; margin:0; }
  .op .act label { display:flex; flex-direction:column; gap:var(--space-4); font-size:var(--font-size-caption); color:var(--color-ink-secondary); flex:1 1 140px; }
  .op-btns { display:flex; flex-wrap:wrap; gap:var(--space-8); flex-basis:100%; }
  .op-modes { margin:0 0 var(--space-16); display:grid; grid-template-columns:auto 1fr; gap:var(--space-4) var(--space-12); font-size:var(--font-size-small); }
  .op-modes dt { font-weight:600; color:var(--color-ink); }
  .op-modes dd { margin:0; color:var(--color-ink-secondary); }
  .op input, .op select { font:inherit; font-size:var(--font-size-small); padding:var(--space-8) var(--space-12); border:1px solid var(--color-control-line);
                          border-radius:var(--radius-control); background:var(--color-surface); color:var(--color-ink); min-height:40px; inline-size:100%; }
  .op button { padding:var(--space-8) var(--space-16); min-height:40px; font-size:var(--font-size-small); }
  .op button.quiet { background:var(--color-sand); color:var(--color-ink); }
  .op button.danger { background:var(--color-surface); border:1.5px solid var(--color-warn); color:var(--color-warn); font-weight:600; }
  .op-facts { display:grid; grid-template-columns:repeat(auto-fill, minmax(200px, 1fr)); gap:var(--space-12) var(--space-24); margin:0; }
  .op-facts div { margin:0; }
  .op-facts dt { color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
  .op-facts dd { margin:0; color:var(--color-ink); overflow-wrap:anywhere; }
  .op-facts .sub { display:block; color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .op-notice { margin:var(--space-24) 0 0; padding:var(--space-12) var(--space-16); border-radius:var(--radius-card); background:var(--color-ink); color:var(--color-surface); }
  .op-notice.warn { background:var(--color-warn-wash); color:var(--color-ink); border:1px solid var(--color-warn-line); }
  .op-ticket { font-family:ui-monospace, monospace; font-size:var(--font-size-small); word-break:break-all; background:var(--color-sand);
               padding:var(--space-12); border-radius:var(--radius-control); user-select:all; }
  .op-filter { display:flex; gap:var(--space-8); flex-wrap:wrap; margin:0 0 var(--space-12); }
  .op-filter a { font-size:var(--font-size-small); padding:var(--space-4) var(--space-12); border-radius:var(--radius-chip); border:1px solid var(--color-border);
                 text-decoration:none; color:var(--color-ink-secondary); min-height:32px; display:inline-flex; align-items:center; }
  .op-filter a[aria-current="true"] { background:var(--color-ink); color:var(--color-surface); border-color:var(--color-ink); }
  .op-door { max-width:var(--measure-form); margin:var(--space-48) auto; }
  .op-door form { display:flex; flex-direction:column; gap:var(--space-12); margin-top:var(--space-16); }
  .op-door input { font-size:var(--font-size-title); letter-spacing:0.3em; }
  .op-fine { color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .op-door .op-pk { display:flex; flex-direction:column; gap:var(--space-12); margin-top:var(--space-16); }
  .op-door .op-pk .op-notice { margin:0; }
  .op-door .op-pk + form { margin-top:var(--space-12); }
  .op-door form + .op-fine { margin-top:var(--space-16); }
  .op-scroll + .op-fine { margin-top:var(--space-12); }
  @media (max-width: 720px) {
    .op-top { flex-wrap:wrap; gap:var(--space-8); }
    .op-tabs { order:3; flex-basis:100%; margin-inline:calc(var(--space-16) * -1); padding-inline:var(--space-16); }
    .op-who { margin-inline-start:auto; }
    .op-who > span { display:none; }
    .op h1 { font-size:var(--font-size-title); margin-top:var(--space-24); }
    .op-tiles, .op-tiles:has(> :nth-child(5):last-child) { grid-template-columns:repeat(2, minmax(0, 1fr)); }
    .op-tile b { font-size:var(--font-size-title); }
    .op-cards { grid-template-columns:1fr; }
  }
`;

// ── values ───────────────────────────────────────────────────────────────────────────────────────────────────────

const int = (n: number): string => Math.round(n).toLocaleString('en-US');
export const usd = (n: number): string => (n === 0 ? '$0' : n < 0.01 ? '<$0.01' : n < 100 ? `$${n.toFixed(2)}` : `$${int(n)}`);
const big = (n: number): string => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M` : n >= 10_000 ? `${Math.round(n / 1000)}k` : int(n));
const utc = (d: Date): string => `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
function ago(d: Date | null, now: Date): string {
  if (!d) return '—';
  const m = Math.round((now.getTime() - d.getTime()) / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}
const when = (d: Date | null, now: Date): string => (d ? `<time datetime="${d.toISOString()}" title="${esc(utc(d))}">${esc(ago(d, now))}</time>` : '—');
const chip = (text: string, tone = ''): string => `<span class="chip${tone ? ` ${tone}` : ''}">${esc(text)}</span>`;
/** A table; on a phone each row becomes a small card, every cell carrying its column's name (`data-l`). */
const labelled = (head: readonly string[], row: string): string => { let i = 0; return row.replace(/<td\b/g, () => `<td data-l="${esc(head[i++] ?? '')}"`); };
const table = (head: readonly string[], rows: readonly string[], numeric: readonly number[] = []): string => rows.length === 0 ? ''
  : `<div class="op-scroll"><table class="opt"><thead><tr>${head.map((h, i) => `<th${numeric.includes(i) ? ' class="n"' : ''} scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => labelled(head, r)).join('')}</tbody></table></div>`;
const empty = (text: string): string => `<p class="op-empty op-scroll">${esc(text)}</p>`;
const wsHref = (id: string): string => `${OPERATOR_BASE}/workspaces/${encodeURIComponent(id)}`;
const nameOf = (names: ReadonlyMap<string, string>, id: string | null): string =>
  id ? `<a href="${esc(wsHref(id))}">${esc(names.get(id) ?? id.slice(0, 8))}</a>` : '<span class="sub">Everyone</span>';

const KIND_WORDS: Readonly<Record<string, string>> = {
  brand: 'Brand', online_shop: 'Online shop', retail: 'Shop', agency: 'Agency', services: 'Services', startup: 'Startup',
  manufacturer: 'Maker', trading: 'Trading', wholesale: 'Wholesale', other: 'Other',
};
const BILLING_WORDS: Readonly<Record<string, string>> = { none: 'Not started', trial: 'On trial', active: 'Paying', past_due: 'Payment past due', lapsed: 'Lapsed' };
const placeOf = (w: { readonly kind: string | null; readonly country: string | null }): string =>
  [w.kind ? KIND_WORDS[w.kind] ?? w.kind : null, w.country].filter(Boolean).join(' · ') || '—';

export const FLAG_NAME = (f: string): string => FLAG_WORDS[f]?.name ?? f;

// ── the frame ────────────────────────────────────────────────────────────────────────────────────────────────────

export function operatorPage(input: {
  readonly title: string; readonly active: OpTab | null; readonly who: string | null; readonly body: string;
  readonly notice?: { readonly text: string; readonly tone?: 'warn' } | null;
}): string {
  const tabs = input.active === null ? '' : `<nav class="op-tabs" aria-label="Console">${TABS.map((t) =>
    `<a href="${t.href}"${t.id === input.active ? ' aria-current="page"' : ''}>${t.label}</a>`).join('')}</nav>`;
  const who = input.who ? `<div class="op-who"><span>${esc(input.who)}</span><a href="${OPERATOR_BASE}/passkeys"${input.active === 'passkeys' ? ' aria-current="page"' : ''}>Passkeys</a><form method="post" action="${OPERATOR_BASE}/sign-out"><button type="submit">Sign out</button></form></div>` : '';
  const notice = input.notice ? `<p class="op-notice${input.notice.tone === 'warn' ? ' warn' : ''}" role="status">${esc(input.notice.text)}</p>` : '';
  return publicFrame({
    locale: 'en', title: `${input.title} · Nomi operator`, noindex: true, mainClass: 'op', extraCss: OP_CSS,
    body: `<header class="op-top"><a class="op-brand" href="${OPERATOR_BASE}">Nomi<small>operator</small></a>${tabs}${who}</header>${notice}${input.body}`,
  });
}

export const outcomeNotice = (outcome: string | null): { text: string; tone?: 'warn' } | null => {
  if (!outcome) return null;
  const text = OUTCOME_WORDS[outcome];
  if (!text) return null;
  const good = ['added', 'removed', 'suspended', 'restored', 'on', 'off', 'approved', 'refused', 'revoked', 'set', 'granted', 'exempt', 'billed', 'earned', 'unearned'];
  return good.includes(outcome) ? { text } : { text, tone: 'warn' };
};

/**
 * The one script in the console (0288): the passkey ceremonies, which only a browser can run. Same-origin JSON posts;
 * the server checks every answer (src/security/passkey.ts) and decides where to go.
 */
const PASSKEY_SCRIPT = `<script>(()=>{
const b64=(b)=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
const unb=(s)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),(c)=>c.charCodeAt(0));
const say=(t)=>{const m=document.getElementById('op-pk-msg');if(m){m.textContent=t||'';m.hidden=!t;}};
const post=(u,b)=>fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b||{}),credentials:'same-origin'}).then((r)=>r.json());
const why=(e,fallback)=>e&&e.name==='NotAllowedError'?'The passkey was not used. Try again.':(e&&e.message)||fallback;
const open=document.getElementById('op-pk-open');
if(open){if(!window.PublicKeyCredential){open.hidden=true;}else open.addEventListener('click',async()=>{say('');open.disabled=true;try{
const o=await post('${OPERATOR_BASE}/passkey/start');if(!o.ok)throw new Error(o.say);
const c=await navigator.credentials.get({publicKey:{challenge:unb(o.challenge),rpId:o.rpId,allowCredentials:o.allow.map((id)=>({type:'public-key',id:unb(id)})),userVerification:'required',timeout:120000}});
const r=c.response;const x=await post('${OPERATOR_BASE}/passkey/open',{id:b64(c.rawId),clientDataJSON:b64(r.clientDataJSON),authenticatorData:b64(r.authenticatorData),signature:b64(r.signature)});
if(x.ok){location.assign(x.to);return;}throw new Error(x.say);
}catch(e){say(why(e,'That did not work. Try again, or send yourself a code.'));}finally{open.disabled=false;}});}
const add=document.getElementById('op-pk-add');
if(add){if(!window.PublicKeyCredential){add.disabled=true;say('This browser cannot make a passkey.');}else add.addEventListener('click',async()=>{say('');add.disabled=true;try{
const name=(document.getElementById('op-pk-name')||{}).value||'';
const o=await post('${OPERATOR_BASE}/passkeys/start');if(!o.ok)throw new Error(o.say);
const c=await navigator.credentials.create({publicKey:{challenge:unb(o.challenge),rp:{id:o.rpId,name:'Nomi operator'},user:{id:unb(o.userId),name:o.userName,displayName:o.userName},
pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{residentKey:'preferred',userVerification:'required'},
excludeCredentials:o.exclude.map((id)=>({type:'public-key',id:unb(id)})),attestation:'none',timeout:120000}});
const r=c.response;if(!r.getPublicKey||!r.getAuthenticatorData)throw new Error('This browser cannot make a passkey here. Try Safari or Chrome.');
const x=await post('${OPERATOR_BASE}/passkeys/add',{name,id:b64(c.rawId),clientDataJSON:b64(r.clientDataJSON),authenticatorData:b64(r.getAuthenticatorData()),publicKey:b64(r.getPublicKey()),algorithm:r.getPublicKeyAlgorithm()});
if(x.ok){location.assign(x.to);return;}throw new Error(x.say);
}catch(e){say(why(e,'The passkey was not added. Try again.'));}finally{add.disabled=false;}});}
})();</script>`;

// ── the door ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type DoorState =
  | { readonly kind: 'no_mail' }
  | { readonly kind: 'ask' ; readonly problem?: 'slowed' | 'not_sent'; readonly passkey?: boolean }
  | { readonly kind: 'code'; readonly to: string; readonly problem?: 'wrong' | 'expired' };

export function renderDoor(s: DoorState): string {
  const body = (() => {
    switch (s.kind) {
      case 'no_mail':
        return `<h1>The console cannot open</h1><p>It opens with a code sent by e-mail, and this server has no mail sender set up.</p>`;
      case 'ask':
        return `<h1>Operator console</h1><p>Every workspace, from one place. ${s.passkey ? 'Open it with your passkey, or with a code we send to your sign-in address.' : 'To open it, we send a code to your sign-in address.'}</p>
${s.problem === 'slowed' ? '<p class="op-notice warn">Too many codes in a short time. Wait fifteen minutes.</p>' : ''}${s.problem === 'not_sent' ? '<p class="op-notice warn">The code could not be sent. Try again in a minute.</p>' : ''}
${s.passkey ? `<div class="op-pk"><button type="button" id="op-pk-open">Use your passkey</button><p class="op-notice warn" id="op-pk-msg" role="status" hidden></p></div>
<form method="post" action="${OPERATOR_BASE}/code"><button type="submit" class="quiet">Send me a code instead</button></form>`
  : `<form method="post" action="${OPERATOR_BASE}/code"><button type="submit">Send me a code</button></form>`}
<p class="op-fine">The console closes after 30 minutes without use, and after 8 hours in any case. Everything you look at and do here is logged.</p>${s.passkey ? PASSKEY_SCRIPT : ''}`;
      case 'code':
        return `<h1>Enter the code</h1><p>We sent six digits to ${esc(s.to)}. They work for ten minutes.</p>
${s.problem === 'wrong' ? '<p class="op-notice warn">That code is not right.</p>' : ''}${s.problem === 'expired' ? '<p class="op-notice warn">That code has expired or was tried too often. Send a new one.</p>' : ''}
<form method="post" action="${OPERATOR_BASE}/open"><label for="op-code" class="op-fine">Code</label>
<input id="op-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required autofocus>
<button type="submit">Open the console</button></form>
<form method="post" action="${OPERATOR_BASE}/code"><button type="submit" class="op-link-btn">Send a new code</button></form>`;
    }
  })();
  return operatorPage({ title: 'Sign in', active: null, who: null, body: `<section class="op-door">${body}</section>` });
}

// ── passkeys (0288) ──────────────────────────────────────────────────────────────────────────────────────────────

export function renderPasskeys(keys: readonly { readonly id: string; readonly name: string; readonly createdAt: Date; readonly lastUsedAt: Date | null }[],
                               now: Date, ready: boolean): string {
  const rows = keys.map((k) => `<tr><td>${esc(k.name)}</td><td>${when(k.createdAt, now)}</td><td>${when(k.lastUsedAt, now)}</td><td><form class="act" method="post" action="${OPERATOR_BASE}/passkeys/remove">${hidden('id', k.id)}<button type="submit" class="quiet" onclick="return confirm(this.dataset.confirm)" data-confirm="Remove this passkey? It stops opening the console.">Remove</button></form></td></tr>`);
  const addCard = ready
    ? `<div class="op-card"><h3>Add a passkey</h3><p>Touch ID, Face ID or your phone opens the console instead of a mailed code. Add one on each device you use.</p>
<div class="act"><label>Name<input id="op-pk-name" maxlength="60" placeholder="MacBook"></label><div class="op-btns"><button type="button" id="op-pk-add">Add a passkey</button></div></div>
<p class="op-notice warn" id="op-pk-msg" role="status" hidden></p></div>`
    : '<div class="op-card"><h3>Add a passkey</h3><p>This server has no https address set (PUBLIC_BASE_URL), so a passkey cannot be made for it.</p></div>';
  return `<h1>Passkeys</h1><p class="lede">Open the console with a passkey. The code by e-mail still works if a device is lost.</p>
<div class="op-cards">${addCard}</div>
<h2>Yours</h2>${rows.length ? table(['Name', 'Added', 'Last used', ''], rows) : empty('No passkey yet.')}${ready ? PASSKEY_SCRIPT : ''}`;
}

// ── overview ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type OverviewData = {
  readonly now: Date;
  readonly attention: readonly Attention[];
  readonly workspaces: readonly OpWorkspace[];
  readonly costToday: number;
  readonly cost30: number;
  readonly errors24h: number;
  readonly failedSends24h: number;
  readonly lastBackup: OpBackup | null;
  readonly spend: OpSpend | null;
};

export function renderOverview(d: OverviewData): string {
  const ws = d.workspaces;
  const week = ws.filter((w) => (w.signedUpAt ?? w.createdAt) && d.now.getTime() - (w.signedUpAt ?? w.createdAt)!.getTime() < 7 * 86_400_000).length;
  const activeToday = ws.filter((w) => w.lastCustomerAt && d.now.getTime() - w.lastCustomerAt.getTime() < 86_400_000).length;
  const customers = ws.reduce((n, w) => n + w.customersMonth, 0);
  const extra = ws.reduce((n, w) => n + w.extraMonth, 0);
  const paying = ws.filter((w) => w.billingStatus === 'active').length;
  const trial = ws.filter((w) => w.billingStatus === 'trial').length;
  const share = d.spend ? Math.max(d.spend.tokens / d.spend.maxTokens, d.spend.calls / d.spend.maxCalls) : null;
  const tile = (href: string, value: string, label: string): string => `<a class="op-tile" href="${href}"><b>${esc(value)}</b><span>${esc(label)}</span></a>`;
  const attention = d.attention.length === 0
    ? '<p class="op-calm-mark">Nothing needs you. Every check below is in order.</p>'
    : `<ul class="op-list">${d.attention.map((a) => `<li><span class="op-dot ${a.level === 'act' ? 'need' : 'warn'}" aria-hidden="true"></span><a href="${esc(a.href)}">${esc(a.text)}</a></li>`).join('')}</ul>`;
  return `<h1>Overview</h1><p class="lede">Every workspace on Nomi, as of ${esc(utc(d.now))}.</p>
<h2>Needs you</h2>${attention}
<h2>At a glance</h2>
<div class="op-tiles">
${tile(`${OPERATOR_BASE}/workspaces`, int(ws.length), `workspaces · ${week} new this week`)}
${tile(`${OPERATOR_BASE}/workspaces?show=active`, int(activeToday), 'heard from a customer today')}
${tile(`${OPERATOR_BASE}/workspaces`, int(customers), `customers answered this month${extra ? ` · ${int(extra)} past the plan` : ''}`)}
${tile(`${OPERATOR_BASE}/workspaces?show=billing`, `${paying} · ${trial}`, 'paying · on trial')}
${tile(`${OPERATOR_BASE}/money`, usd(d.costToday), `model cost today · ${usd(d.cost30)} in 30 days`)}
${tile(`${OPERATOR_BASE}/money#ceiling`, share === null ? '—' : `${Math.floor(share * 100)}%`, 'of today\'s ceiling used')}
${tile(`${OPERATOR_BASE}/trouble`, `${int(d.failedSends24h)} · ${int(d.errors24h)}`, 'failed sends · kinds of error, 24 h')}
${tile(`${OPERATOR_BASE}/installation#backups`, d.lastBackup ? ago(d.lastBackup.takenAt, d.now) : 'none', 'last backup')}
</div>`;
}

// ── workspaces ───────────────────────────────────────────────────────────────────────────────────────────────────

export type WorkspaceFilter = 'all' | 'active' | 'trial' | 'billing' | 'suspended' | 'trouble';
const FILTERS: readonly { readonly id: WorkspaceFilter; readonly label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'active', label: 'Heard today' }, { id: 'trial', label: 'On trial' },
  { id: 'billing', label: 'Billing' }, { id: 'trouble', label: 'Channel trouble' }, { id: 'suspended', label: 'Suspended' },
];
export const parseFilter = (v: unknown): WorkspaceFilter => (FILTERS.some((f) => f.id === v) ? (v as WorkspaceFilter) : 'all');

export function filterWorkspaces(ws: readonly OpWorkspace[], f: WorkspaceFilter, now: Date): readonly OpWorkspace[] {
  switch (f) {
    case 'all': return ws;
    case 'active': return ws.filter((w) => w.lastCustomerAt && now.getTime() - w.lastCustomerAt.getTime() < 86_400_000);
    case 'trial': return ws.filter((w) => w.billingStatus === 'trial');
    case 'billing': return ws.filter((w) => w.billingStatus !== 'none' || w.exempt);
    case 'trouble': return ws.filter((w) => w.channelsTrouble > 0);
    case 'suspended': return ws.filter((w) => w.suspended);
  }
}

const statusChips = (w: OpWorkspace): string => [
  w.suspended ? chip('Suspended', 'needs') : !w.active ? chip('Closed', 'quiet') : '',
  w.billingStatus === 'active' ? chip('Paying', 'ok') : w.billingStatus === 'trial' ? chip('Trial') : w.billingStatus === 'past_due' ? chip('Past due', 'needs')
    : w.billingStatus === 'lapsed' ? chip('Lapsed', 'warn') : w.exempt ? chip('Exempt') : '',
  w.signedUpAt ? '' : chip('Made by you'),
  ...w.flags.filter((f) => f !== 'global_silence' || !w.suspended).map((f) => chip(FLAG_NAME(f), 'warn')),
].join('');

const customersCell = (w: OpWorkspace): string => {
  const cap = w.planCustomers;
  const line = cap ? `${int(w.customersMonth)} of ${int(cap)}` : int(w.customersMonth);
  return `${esc(line)}${w.extraMonth ? `<span class="sub">+${int(w.extraMonth)} past the plan</span>` : ''}`;
};

export function renderWorkspaces(ws: readonly OpWorkspace[], filter: WorkspaceFilter, total: number, costByWs: CostSummary['byWorkspace'], now: Date): string {
  const filters = `<nav class="op-filter" aria-label="Show">${FILTERS.map((f) =>
    `<a href="${OPERATOR_BASE}/workspaces${f.id === 'all' ? '' : `?show=${f.id}`}"${f.id === filter ? ' aria-current="true"' : ''}>${esc(f.label)}</a>`).join('')}</nav>`;
  const rows = ws.map((w) => `<tr>
<td><a href="${esc(wsHref(w.id))}">${esc(w.name)}</a><span class="sub">${esc(placeOf(w))}</span></td>
<td>${statusChips(w) || '<span class="sub">—</span>'}</td>
<td class="n">${customersCell(w)}</td>
<td class="n">${esc(usd(costByWs.get(w.id)?.usd ?? 0))}<span class="sub">${int(w.callsToday)} calls today</span></td>
<td class="n">${w.channelsLive}${w.channelsTrouble ? `<span class="sub">${chip(`${w.channelsTrouble} need attention`, 'needs')}</span>` : ''}</td>
<td>${when(w.lastCustomerAt, now)}</td>
<td>${when(w.lastSignInAt, now)}</td>
<td>${when(w.signedUpAt ?? w.createdAt, now)}</td>
</tr>`);
  return `<h1>Workspaces</h1><p class="lede">${int(total)} in all, practice copies left out. Customers are this month's; cost is the last 30 days.</p>
${filters}${rows.length ? table(['Workspace', 'State', 'Customers', 'Model cost', 'Channels', 'Last customer', 'Last sign-in', 'Joined'], rows, [2, 3, 4]) : empty('None to show.')}`;
}

export type WorkspaceDetail = {
  readonly w: OpWorkspace;
  readonly cost30: { readonly usd: number; readonly calls: number; readonly tokens: number };
  readonly channels: readonly OpChannel[];
  readonly failed: readonly OpFailedSend[];
  readonly errors: readonly OpError[];
  readonly quiet: readonly OpQuiet[];
  readonly flags: readonly OpFlag[];
  readonly ask: OpConnectionAsk | null;
  readonly installation: boolean;
  readonly now: Date;
};

const hidden = (name: string, value: string): string => `<input type="hidden" name="${esc(name)}" value="${esc(value)}">`;

export function renderWorkspace(d: WorkspaceDetail): string {
  const { w, now } = d;
  const act = (path: string, inner: string): string => `<form class="act" method="post" action="${esc(`${wsHref(w.id)}/${path}`)}">${btnRow(inner)}</form>`;
  const facts: readonly [string, string][] = [
    ['Kind', esc(w.kind ? KIND_WORDS[w.kind] ?? w.kind : '—')], ['Country', esc(w.country ?? '—')],
    ['Joined', `${when(w.signedUpAt ?? w.createdAt, now)}${w.signedUpAt ? '' : ' <span class="sub">made by you</span>'}`],
    ['Plan', esc(w.planId ?? 'None')], ['Billing', esc(BILLING_WORDS[w.billingStatus] ?? w.billingStatus)], ['Trial ends', when(w.trialEndsAt, now)],
    ['Card saved', w.cardSaved ? 'Yes' : 'No'], ['Customers this month', customersCell(w)],
    ['Model cost, 30 days', `${esc(usd(d.cost30.usd))} <span class="sub">${int(d.cost30.calls)} calls · ${esc(big(d.cost30.tokens))} tokens</span>`],
    ['Today', `${int(w.callsToday)} calls · ${esc(big(w.tokensToday))} tokens`], ['Send limit', w.sendCeiling ? `${int(w.sendCeiling)} a day` : '—'],
    ['Sends alone', w.earnedAt ? `since ${when(w.earnedAt, now)}` : w.signedUpAt ? 'Not yet' : 'Made by you: yes'],
    ['Last customer', when(w.lastCustomerAt, now)], ['Last sign-in', when(w.lastSignInAt, now)],
    ['Customers held quiet', int(w.quietNow)], ['Id', `<span class="sub">${esc(w.id)}</span>`],
  ];
  const channelRows = d.channels.map((c) => `<tr><td>${esc(CHANNEL_NAME[c.kind] ?? c.kind)}</td><td>${channelChip(c.status)}</td><td class="n">${c.failures}</td><td>${when(c.lastInboundAt, now)}</td><td>${esc(c.trouble ?? '')}</td></tr>`);
  const failedRows = d.failed.map((f) => `<tr><td>${esc(f.channel)}</td><td>${esc(f.reason)}</td><td class="n">${int(f.failed)}</td><td>${when(f.lastAt, now)}</td></tr>`);
  const errorRows = d.errors.map((e) => `<tr><td>${esc(e.name)}<span class="sub">${esc(e.message.slice(0, 160))}</span></td><td class="n">${int(e.count)}</td><td>${when(e.lastSeen, now)}</td></tr>`);
  const on = new Set(d.flags.map((f) => f.flag));
  const switchCard = (flag: string): string => {
    const words = FLAG_WORDS[flag]!;
    const isOn = on.has(flag);
    const suspendedSilence = flag === 'global_silence' && w.suspended;
    return `<div class="op-card"><h3>${esc(words.name)} ${isOn ? chip('On', 'warn') : chip('Off')}</h3><p>${esc(words.does)}</p>${
      suspendedSilence ? '<p class="op-fine">On because the workspace is suspended: restoring it switches this off.</p>'
      : isOn ? act('flag/clear', `${hidden('flag', flag)}<button type="submit" class="quiet">Switch off</button>`)
      : act('flag/set', `${hidden('flag', flag)}<label>Why<input name="reason" required maxlength="500"></label><button type="submit">Switch on</button>`)}</div>`;
  };
  const suspendCard = d.installation
    ? '<div class="op-card"><h3>Suspend</h3><p>This is the installation\'s own workspace. It cannot be suspended from here.</p></div>'
    : w.suspended
      ? `<div class="op-card danger"><h3>Suspended</h3><p>Nobody there can sign in, no model is asked and nothing is sent. Restoring undoes exactly what the suspension did.</p>${act('restore', '<button type="submit">Restore</button>')}</div>`
      : `<div class="op-card danger"><h3>Suspend</h3><p>Silences it, marks its Page refused, and signs everyone out. Use it for abuse or a payment dispute.</p>${act('suspend', '<label>Why (kept on the record)<input name="reason" required maxlength="500"></label><button type="submit" class="danger" onclick="return confirm(this.dataset.confirm)" data-confirm="Suspend this workspace? Everyone there is signed out and nothing is sent.">Suspend</button>')}</div>`;
  const askCard = d.ask
    ? `<div class="op-card"><h3>First connection ${d.ask.decision ? chip(d.ask.decision === 'approved' ? 'Approved' : 'Refused', d.ask.decision === 'approved' ? 'ok' : 'needs') : chip('Waiting', 'warn')}</h3>
<p>Asked ${when(d.ask.askedAt, now)} to connect ${esc(d.ask.page)}.${d.ask.website ? ` Website: ${esc(d.ask.website)}.` : ''}</p>
${act('connection', `<label>Note (never shown to them)<input name="note" maxlength="500"></label><button type="submit" name="decision" value="approved">Approve</button><button type="submit" name="decision" value="refused" class="quiet">Refuse</button>`)}</div>`
    : `<div class="op-card"><h3>First connection</h3><p>They have not asked. You can approve before they do.</p>${act('connection', '<button type="submit" name="decision" value="approved" class="quiet">Approve now</button>')}</div>`;
  const billingCards = `<div class="op-card"><h3>Send limit</h3><p>How many of the assistant's messages it may send in a day. Their own replies are never counted.</p>
${act('send-ceiling', `<label>Messages a day<input name="ceiling" type="number" min="1" max="10000" required value="${w.sendCeiling ?? ''}"></label><button type="submit">Save</button>`)}</div>
${w.signedUpAt ? `<div class="op-card"><h3>Trial</h3><p>Grant a trial by name before they subscribe (1 to 90 days).</p>
${act('trial', '<label>Days<input name="days" type="number" min="1" max="90" value="14" required></label><button type="submit">Grant</button>')}</div>
<div class="op-card"><h3>Sends alone ${w.earnedAt ? chip('Yes', 'ok') : chip('Not yet')}</h3><p>A self-serve workspace starts with drafts and earns sending alone. You can lift or restore that gate.</p>
${act('earned', w.earnedAt ? `${hidden('earned', 'no')}<button type="submit" class="quiet">Back to drafts</button>` : `${hidden('earned', 'yes')}<button type="submit">Let it send alone</button>`)}</div>` : ''}
<div class="op-card"><h3>Billing ${w.exempt ? chip('Exempt') : chip('Billed')}</h3><p>Keep a pilot off billing, or put it back on.</p>
${act('exempt', w.exempt ? `${hidden('exempt', 'no')}<button type="submit" class="quiet">Put back on billing</button>` : `${hidden('exempt', 'yes')}<button type="submit" class="quiet">Keep off billing</button>`)}</div>`;
  return `<p class="op-fine op-crumb"><a href="${OPERATOR_BASE}/workspaces">← Workspaces</a></p>
<h1>${esc(w.name)}</h1><p class="lede">${statusChips(w) || chip('Active', 'ok')}</p>
<dl class="op-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>
<h2 id="channels">Channels</h2>${channelRows.length ? table(['Channel', 'State', 'Failures in a row', 'Last heard', 'Problem'], channelRows, [2]) : empty('No channel connected.')}
<h2 id="sends">Failed sends, 7 days</h2>${failedRows.length ? table(['Channel', 'Reason', 'Failed', 'Last'], failedRows, [2]) : empty('None.')}
<h2 id="errors">Errors, 14 days</h2>${errorRows.length ? table(['Error', 'Times', 'Last'], errorRows, [1]) : empty('None.')}
<h2 id="act">Act</h2><p class="op-fine">Each action is logged with your name.</p>
<div class="op-cards">${suspendCard}${askCard}${billingCards}</div>
<h2 id="switches">Switches for this workspace</h2>
<div class="op-cards">${['global_silence', 'force_draft', 'connections_off', 'practice_off', 'disclose_first'].map(switchCard).join('')}</div>`;
}

const CHANNEL_NAME: Readonly<Record<string, string>> = {
  whatsapp: 'WhatsApp', instagram: 'Instagram', messenger: 'Messenger', email: 'E-mail', telegram: 'Telegram', web_chat: 'Website chat',
  meta_page: 'Facebook Page', line: 'LINE', wechat: 'WeChat', rednote: 'RedNote',
};
const channelChip = (status: string): string =>
  status === 'connected' ? chip('Working', 'ok') : status === 'connecting' ? chip('Connecting') : status === 'degraded' ? chip('Degraded', 'warn') : chip('Needs attention', 'needs');

// ── money ────────────────────────────────────────────────────────────────────────────────────────────────────────

export type MoneyData = {
  readonly now: Date;
  readonly days: readonly string[];
  readonly summary: CostSummary;
  readonly today: number;
  readonly spend: OpSpend | null;
  readonly names: ReadonlyMap<string, string>;
  readonly workspaces: readonly OpWorkspace[];
};

export function renderMoney(d: MoneyData): string {
  const s = d.summary;
  const max = Math.max(...d.days.map((x) => s.byDay.get(x) ?? 0), 0.000001);
  const bars = d.days.map((x) => { const v = s.byDay.get(x) ?? 0; return `<i style="block-size:${Math.max(1, Math.round((v / max) * 100))}%" title="${esc(`${x}: ${usd(v)}`)}"></i>`; }).join('');
  const spend = d.spend;
  const bar = (used: number, cap: number): string => {
    const share = cap > 0 ? used / cap : 0;
    return `<div class="op-bar${share >= 1 ? ' fail' : share >= 0.8 ? ' warn' : ''}"><i style="inline-size:${Math.min(100, Math.round(share * 100))}%"></i></div>`;
  };
  const byWs = [...s.byWorkspace].sort((a, b) => b[1].usd - a[1].usd).slice(0, 25)
    .map(([id, v]) => `<tr><td>${nameOf(d.names, id)}</td><td class="n">${esc(usd(v.usd))}</td><td class="n">${int(v.calls)}</td><td class="n">${esc(big(v.tokens))}</td></tr>`);
  const byModel = [...s.byModel].sort((a, b) => b[1].calls - a[1].calls)
    .map(([m, v]) => `<tr><td>${esc(m)}</td><td class="n">${v.usd === null ? 'no list price' : esc(usd(v.usd))}</td><td class="n">${int(v.calls)}</td><td class="n">${esc(big(v.tokens))}</td></tr>`);
  const byKind = [...s.byKind].sort((a, b) => b[1].usd - a[1].usd)
    .map(([k, v]) => `<tr><td>${esc(KIND_NAME[k] ?? k)}</td><td class="n">${esc(usd(v.usd))}</td><td class="n">${int(v.calls)}</td></tr>`);
  const counts = (status: string) => d.workspaces.filter((w) => w.billingStatus === status).length;
  const extra = d.workspaces.reduce((n, w) => n + w.extraMonth, 0);
  return `<h1>Money</h1><p class="lede">Model cost is an estimate from list prices, in US dollars. The provider's invoice is the truth.</p>
<div class="op-tiles">
<div class="op-tile"><b>${esc(usd(d.today))}</b><span>today</span></div>
<div class="op-tile"><b>${esc(usd(s.usd))}</b><span>last 30 days · ${int(s.calls)} calls</span></div>
<div class="op-tile"><b>${counts('active')}</b><span>paying · ${counts('trial')} on trial</span></div>
<div class="op-tile"><b>${counts('past_due') + counts('lapsed')}</b><span>past due or lapsed</span></div>
<div class="op-tile"><b>${int(extra)}</b><span>customers past a plan, this month</span></div>
</div>
${s.unpricedCalls ? `<p class="op-fine">${int(s.unpricedCalls)} calls were to a model with no list price here: counted, not priced.</p>` : ''}
<h2>Each day, 30 days</h2><div class="op-days" role="img" aria-label="Model cost each day for 30 days">${bars}</div>
<div class="op-days-foot"><span>${esc(d.days[0] ?? '')}</span><span>highest ${esc(usd(max))}</span><span>${esc(d.days[d.days.length - 1] ?? '')}</span></div>
<h2 id="ceiling">Today against the daily ceiling</h2>
${spend ? `<div class="op-cards"><div class="op-card"><h3>Tokens</h3><p>${int(spend.tokens)} of ${int(spend.maxTokens)}</p>${bar(spend.tokens, spend.maxTokens)}
<h3>Calls</h3><p>${int(spend.calls)} of ${int(spend.maxCalls)}</p>${bar(spend.calls, spend.maxCalls)}</div>
<div class="op-card"><h3>Change the ceiling</h3><p>Past it, workspaces that signed themselves up wait; yours never do.${spend.setBy ? ` Last set by ${esc(spend.setBy)}.` : ''}</p>
<form class="act" method="post" action="${OPERATOR_BASE}/money/ceiling"><label>Tokens a day<input name="tokens" type="number" min="1" value="${spend.maxTokens}"></label><label>Calls a day<input name="calls" type="number" min="1" value="${spend.maxCalls}"></label><div class="op-btns"><button type="submit">Save</button></div></form></div></div>` : empty('The ceiling could not be read.')}
<h2>By workspace, 30 days</h2>${byWs.length ? table(['Workspace', 'Cost', 'Calls', 'Tokens'], byWs, [1, 2, 3]) : empty('No model calls in 30 days.')}
<h2>By model</h2>${byModel.length ? table(['Model', 'Cost', 'Calls', 'Tokens'], byModel, [1, 2, 3]) : empty('None.')}
<h2>By kind of work</h2>${byKind.length ? table(['Work', 'Cost', 'Calls'], byKind, [1, 2]) : empty('None.')}
<p class="op-fine">Plans and prices are made from Stripe with <code>tools/billing.mjs</code>: a price is read from Stripe, never typed here.</p>`;
}

const KIND_NAME: Readonly<Record<string, string>> = {
  analyser: 'Reading a message', writer: 'Writing a reply', copilot: 'Copilot', translation: 'Translation', replay: 'Practice replays',
  vision: 'Photos', reading: 'Documents and pages', staff_group: 'Team groups', transcription: 'Voice notes', other: 'Other',
};

// ── trouble ──────────────────────────────────────────────────────────────────────────────────────────────────────

export type TroubleData = {
  readonly now: Date;
  readonly names: ReadonlyMap<string, string>;
  readonly provider: ProviderHealth;
  readonly errors: readonly OpError[];
  readonly failed: readonly OpFailedSend[];
  readonly channels: readonly OpChannel[];
  readonly quiet: readonly OpQuiet[];
};

export function renderTrouble(d: TroubleData): string {
  const p = d.provider;
  const provider = p.refusingSince
    ? `<p class="op-notice warn">The model provider has refused calls since ${esc(utc(p.refusingSince))} (${esc(p.reason ?? 'unknown')}). ${int(p.refusals)} refusals.${p.words ? ` It said: ${esc(p.words.slice(0, 200))}` : ''}</p>`
    : `<p class="op-calm-mark">The model provider is answering.${p.answeredAgainAt ? ` Back since ${esc(utc(p.answeredAgainAt))}.` : ''}</p>`;
  const errorRows = d.errors.map((e) => `<tr><td>${esc(e.name)}<span class="sub">${esc(e.message.slice(0, 200))}</span></td><td>${esc(e.where)}${e.route ? `<span class="sub">${esc(e.route)}</span>` : ''}</td><td>${e.businessId ? nameOf(d.names, e.businessId) : '—'}</td><td class="n">${int(e.count)}</td><td>${when(e.lastSeen, d.now)}</td><td><span class="sub">#${esc(e.fingerprint.slice(0, 12))}</span></td></tr>`);
  const failedRows = d.failed.map((f) => `<tr><td>${nameOf(d.names, f.businessId)}</td><td>${esc(CHANNEL_NAME[f.channel] ?? f.channel)}</td><td>${esc(f.reason)}</td><td class="n">${int(f.failed)}</td><td>${when(f.lastAt, d.now)}</td></tr>`);
  const troubled = d.channels.filter((c) => c.status !== 'connected' || c.failures > 0);
  const channelRows = troubled.map((c) => `<tr><td>${nameOf(d.names, c.businessId)}</td><td>${esc(CHANNEL_NAME[c.kind] ?? c.kind)}</td><td>${channelChip(c.status)}</td><td class="n">${c.failures}</td><td>${esc(c.trouble ?? '')}</td></tr>`);
  const quietRows = d.quiet.map((q) => `<tr><td>${nameOf(d.names, q.businessId)}</td><td>${esc(QUIET_WHY[q.why] ?? q.why)}</td><td class="n">${int(q.quiet)}</td></tr>`);
  return `<h1>Trouble</h1><p class="lede">What went wrong, where. Never what a customer wrote.</p>
<h2 id="provider">Model provider</h2>${provider}
<h2 id="sends">Failed sends, 7 days</h2>${failedRows.length ? table(['Workspace', 'Channel', 'Reason', 'Failed', 'Last'], failedRows, [3]) : empty('No send failed in 7 days.')}
<h2 id="channels">Channels that need attention</h2>${channelRows.length ? table(['Workspace', 'Channel', 'State', 'Failures in a row', 'Problem'], channelRows, [3]) : empty(`All ${d.channels.length} connected channels are working.`)}
<h2 id="errors">Errors, 14 days</h2>${errorRows.length ? table(['Error', 'Where', 'Workspace', 'Times', 'Last', 'Reference'], errorRows, [3]) : empty('No error in 14 days.')}
<h2 id="quiet">Customers held quiet now</h2><p class="op-fine">Off-topic, prank or abusive customers the assistant stopped answering for a day (rule 176).</p>
${quietRows.length ? table(['Workspace', 'Why', 'Customers'], quietRows, [2]) : empty('Nobody is held quiet.')}`;
}

const QUIET_WHY: Readonly<Record<string, string>> = { off_topic: 'Off topic', prank: 'Prank', abusive: 'Abusive', other: 'Other' };

// ── doors ────────────────────────────────────────────────────────────────────────────────────────────────────────

export type DoorsData = {
  readonly now: Date;
  readonly doors: OpDoors;
  readonly deploymentMode: string;
  readonly cap: number | null;
  readonly selfServe: number;
  readonly invitations: readonly OpInvitation[];
  readonly asks: readonly OpConnectionAsk[];
  readonly requests: readonly OpSiteRequest[];
  readonly approvalsOn: boolean;
  readonly newTicket: { readonly link: string; readonly note: string; readonly expiresAt: Date } | null;
};

export function renderDoorsPage(d: DoorsData): string {
  const mode = d.doors.signupMode ?? d.deploymentMode;
  const modes: readonly [string, string, string][] = [
    ['invite', 'Invitation only', 'Only someone with an invitation link can make a workspace.'],
    ['open', 'Open', 'Anyone can sign up (the cap still holds).'],
    ['closed', 'Closed', 'Nobody can sign up.'],
    ['deployment', 'As deployed', `Follow the server's SIGNUP_MODE (${d.deploymentMode}).`],
  ];
  const current = d.doors.signupMode ?? 'deployment';
  const ticket = d.newTicket
    ? `<div class="op-card"><h3>Invitation made for ${esc(d.newTicket.note)}</h3><p>Good until ${esc(utc(d.newTicket.expiresAt))}, for one workspace. Copy it now: it is not shown again.</p><p class="op-ticket">${esc(d.newTicket.link)}</p></div>` : '';
  const invRows = d.invitations.map((i) => `<tr><td><span class="sub">${esc(i.ref)}…</span></td><td>${esc(i.note ?? '')}</td><td>${chip(i.state[0]!.toUpperCase() + i.state.slice(1), i.state === 'open' ? 'ok' : i.state === 'used' ? '' : 'quiet')}</td><td>${when(i.createdAt, d.now)}</td><td>${esc(utc(i.expiresAt).slice(0, 10))}</td><td>${i.state === 'open' ? `<form class="act" method="post" action="${OPERATOR_BASE}/doors/invite/revoke">${hidden('ref', i.ref)}<button type="submit" class="quiet" onclick="return confirm(this.dataset.confirm)" data-confirm="Take this invitation back? The link stops working.">Take back</button></form>` : ''}</td></tr>`);
  const waiting = d.asks.filter((a) => a.decision === null);
  const decided = d.asks.filter((a) => a.decision !== null);
  const askCard = (a: OpConnectionAsk): string => `<div class="op-card"><h3><a href="${esc(wsHref(a.businessId))}">${esc(a.name)}</a></h3>
<p>${esc(placeOf(a))}. Asked ${when(a.askedAt, d.now)} to connect ${esc(a.page)}.</p>
${a.sells ? `<p>Sells: ${esc(a.sells)}</p>` : ''}${a.website ? `<p>Website: ${esc(a.website)}</p>` : ''}
<form class="act" method="post" action="${esc(`${wsHref(a.businessId)}/connection`)}">${hidden('back', 'doors')}<label>Note (never shown to them)<input name="note" maxlength="500"></label><div class="op-btns"><button type="submit" name="decision" value="approved">Approve</button><button type="submit" name="decision" value="refused" class="quiet">Refuse</button></div></form></div>`;
  const decidedRows = decided.map((a) => `<tr><td>${nameOf(new Map([[a.businessId, a.name]]), a.businessId)}</td><td>${chip(a.decision === 'approved' ? 'Approved' : 'Refused', a.decision === 'approved' ? 'ok' : 'needs')}</td><td>${esc(a.decidedBy ?? '')}</td><td>${when(a.decidedAt, d.now)}</td><td>${esc(a.note ?? '')}</td></tr>`);
  const reqRows = d.requests.map((r) => `<tr><td>${esc(r.business)}<span class="sub">${esc(r.sells ?? '')}</span></td><td><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></td><td>${esc(r.channels ?? '')}</td><td>${when(r.createdAt, d.now)}</td><td>${r.told ? chip('Mailed to you', 'ok') : chip('Never reached your mail', 'warn')}</td></tr>`);
  return `<h1>Doors</h1><p class="lede">Who can come in: sign-up, invitations, first connections and the site's trial requests.</p>
<h2 id="signup">Sign-up</h2>
<div class="op-cards"><div class="op-card"><h3>Now: ${esc(modes.find((m) => m[0] === mode)?.[1] ?? mode)}</h3><p>${int(d.selfServe)} self-serve workspace${d.selfServe === 1 ? '' : 's'}${d.cap !== null ? ` of a cap of ${int(d.cap)}` : ''}.${d.doors.setBy ? ` Last set by ${esc(d.doors.setBy)} ${d.doors.setAt ? when(d.doors.setAt, d.now) : ''}.` : ''}</p>
<dl class="op-modes">${modes.map(([, l, w]) => `<dt>${esc(l)}</dt><dd>${esc(w)}</dd>`).join('')}</dl>
<form class="act" method="post" action="${OPERATOR_BASE}/doors/signup"><label>Sign-up<select name="mode">${modes.map(([v, l]) => `<option value="${v}"${v === current ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label><div class="op-btns"><button type="submit">Save</button></div></form></div>
<div class="op-card"><h3>Make an invitation</h3><p>One link, for one workspace. Say who it is for; they never see your words.</p>
<form class="act" method="post" action="${OPERATOR_BASE}/doors/invite"><label>For<input name="note" required maxlength="200"></label><label>Days<input name="days" type="number" min="1" max="90" value="14" required></label><div class="op-btns"><button type="submit">Make</button></div></form></div>
${ticket}</div>
<h2 id="invitations">Invitations</h2>${invRows.length ? table(['Link', 'For', 'State', 'Made', 'Until', ''], invRows) : empty('No invitation made yet.')}
<h2 id="approvals">First connections</h2>
<p class="op-fine">Approval before a first connection is ${d.approvalsOn ? '<b>on</b>' : 'off'} for everyone (Installation › Switches).</p>
${waiting.length ? `<div class="op-cards">${waiting.map(askCard).join('')}</div>` : empty('No workspace is waiting.')}
${decidedRows.length ? `<h2>Decided</h2>${table(['Workspace', 'Decision', 'By', 'When', 'Note'], decidedRows)}` : ''}
<h2 id="requests">Trial requests from the site</h2>${reqRows.length ? table(['Business', 'E-mail', 'Channels', 'When', ''], reqRows) : empty('No request yet.')}`;
}

// ── installation ─────────────────────────────────────────────────────────────────────────────────────────────────

export type InstallationData = {
  readonly now: Date;
  readonly schema: SchemaState;
  readonly commit: string | null;
  readonly backups: readonly OpBackup[];
  readonly flags: readonly OpFlag[];
  readonly names: ReadonlyMap<string, string>;
};

export function renderInstallation(d: InstallationData): string {
  const global = new Set(d.flags.filter((f) => f.businessId === null).map((f) => f.flag));
  const switchCard = (flag: string): string => {
    const w = FLAG_WORDS[flag]!;
    const on = global.has(flag);
    return `<div class="op-card"><h3>${esc(w.name)} ${on ? chip('On for everyone', 'warn') : chip('Off')}</h3><p>${esc(w.does)}</p>${on
      ? `<form class="act" method="post" action="${OPERATOR_BASE}/installation/flag/clear">${hidden('flag', flag)}<div class="op-btns"><button type="submit" class="quiet">Switch off</button></div></form>`
      : `<form class="act" method="post" action="${OPERATOR_BASE}/installation/flag/set">${hidden('flag', flag)}<label>Why<input name="reason" required maxlength="500"></label><div class="op-btns"><button type="submit"${flag === 'global_silence' ? ' class="danger"' : ''} onclick="return confirm(this.dataset.confirm)" data-confirm="Switch this on for every workspace?">Switch on for everyone</button></div></form>`}</div>`;
  };
  const backupRows = d.backups.map((b) => `<tr><td>${esc(b.name)}</td><td>${when(b.takenAt, d.now)}<span class="sub">${esc(utc(b.takenAt))}</span></td><td class="n">${esc(big(b.bytes))}B</td><td class="n">${b.schemaVersion}</td><td>${b.drillPassed ? chip('Restores', 'ok') : chip('Failed its check', 'needs')}</td></tr>`);
  const perWorkspace = d.flags.filter((f) => f.businessId !== null && (f.flag !== 'force_draft' || f.capability === 'greet'));
  const flagRows = perWorkspace.map((f) => `<tr><td>${nameOf(d.names, f.businessId)}</td><td>${esc(FLAG_NAME(f.flag))}</td><td>${esc(f.reason)}</td><td>${esc(f.setBy)}</td><td>${when(f.setAt, d.now)}</td></tr>`);
  return `<h1>Installation</h1><p class="lede">The server, its database and backups, and the switches that hold for everyone.</p>
<dl class="op-facts">
<div><dt>Database</dt><dd>${d.schema.ok ? chip(`Schema ${d.schema.actual}`, 'ok') : chip(`Schema ${d.schema.actual ?? 'unreadable'}, needs ${d.schema.required}`, 'needs')}</dd></div>
<div><dt>This build needs</dt><dd>${d.schema.required}</dd></div>
<div><dt>Running commit</dt><dd>${d.commit ? `<a href="https://github.com/symow07/nomi/commit/${esc(d.commit)}">${esc(d.commit.slice(0, 7))}</a>` : 'Not deployed from git'}</dd></div>
<div><dt>Checked</dt><dd>${esc(utc(d.now))}</dd></div>
</dl>
<h2 id="backups">Backups</h2>${backupRows.length ? table(['Name', 'Taken', 'Size', 'Schema', 'Restore check'], backupRows, [2, 3]) : empty('No backup recorded.')}
<h2 id="switches">Switches for everyone</h2>
<div class="op-cards">${['global_silence', 'force_draft', 'approve_connections', 'billing_required', 'connections_off', 'practice_off', 'disclose_first'].map(switchCard).join('')}</div>
<h2>Switches on one workspace</h2>${flagRows.length ? table(['Workspace', 'Switch', 'Why', 'By', 'Since'], flagRows) : empty('None.')}`;
}

// ── log ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export function renderLog(rows: readonly OpAuditRow[], names: ReadonlyMap<string, string>, now: Date, showReads: boolean): string {
  const body = rows.map((r) => `<tr><td>${when(r.at, now)}<span class="sub">${esc(utc(r.at))}</span></td><td>${esc(r.who ?? '—')}</td><td>${esc(r.action)}</td><td>${r.target ? nameOf(names, r.target) : ''}</td><td>${r.detail ? `<span class="sub">${esc(JSON.stringify(r.detail).slice(0, 200))}</span>` : ''}</td><td>${esc(r.outcome ?? '')}</td></tr>`);
  return `<h1>Log</h1><p class="lede">Every look and every action in this console, newest first, the last 200. It cannot be changed from here.</p>
<nav class="op-filter" aria-label="Show"><a href="${OPERATOR_BASE}/log"${showReads ? '' : ' aria-current="true"'}>Actions and sign-ins</a><a href="${OPERATOR_BASE}/log?reads=1"${showReads ? ' aria-current="true"' : ''}>Everything, with looks</a></nav>
${body.length ? table(['When', 'Who', 'What', 'Workspace', 'Detail', 'Outcome'], body) : empty('Nothing yet.')}`;
}
