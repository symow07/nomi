import { randomBytes } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Db } from '../../db/client.js';
import { withTenantTx } from '../../db/client.js';
import type { InboundMessageEvent } from '../../channels/whatsapp/parse.js';
import { CHAT_KEY, VISITOR, businessName, chatPageBusiness, newVisitor, visitorLines, visitorMark, type ChatLine } from '../../db/webChat.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { t } from './say.js';
import { esc, publicFrame, publicTop, PUBLIC_TOP_CSS } from './layout.js';
import { parseCookies } from './session.js';
import { makeThrottle, callerKey } from './throttle.js';
import * as show from './values.js';
import { widgetScript } from '../../channels/web_chat/widget.js';
import { icon } from './icons.js';
import { inkOn } from '../../core/channel/webChatLook.js';
import { chatLogo, loadLook } from '../../db/webChatLook.js';
import { cleanPagePath, notePage, noteSeen } from '../../db/webChatVisits.js';
import type { SiteIconReader } from '../../net/siteIcon.js';

/**
 * S7 (Phase 5, item 22) — THE BUSINESS'S CHAT PAGE: `/chat/<key>`, served by Nomi, which the business links to from
 * its site, a profile or a printed code. A buyer writes there, and the answer appears there.
 *
 *   · Nothing to sign up for and nothing fetched from anywhere: the page arrives complete, works without its script
 *     (a plain form that posts and comes back; a link looks again), and the script only asks this page's own mark
 *     every twenty seconds while it is open — and this page itself when the mark moved.
 *   · UI correction Block 8 (F43): with the script, a message is sent without leaving the page. It shows at once as
 *     "Sending…", then "Sent", or "Not sent." with a Try again that posts the very same form (the same `n`: a message
 *     that did arrive is never stored twice). A new answer replaces the thread only — what is being typed stays.
 *     The send is the same POST as the form's, to the same route; no route was added.
 *   · The visitor is a random handle in the page's own cookie (`yf_chat`, this page's path only) — the browser's,
 *     never a name or an address. Clearing it starts a new conversation.
 *   · A message posted here becomes a channel event like a webhook's (`ingest`): stored once (a form sent twice is
 *     the same message), the conversation found or made, the turn queued. Everything after is the product's one
 *     path — the turn, the send gate, the owner's Stop, a person holding it.
 *   · A page switched off, or a workspace that is frozen, answers that it is not answering now, and takes nothing.
 */
export const CHAT_COOKIE = 'yf_chat';
const MAX = 2000;
const NONCE = /^[A-Za-z0-9_-]{16,64}$/;
/** The page asks this often while it is open, whatever the buyer is doing. */
export const CHAT_EVERY_MS = 20_000;
/** Rule 197 — while an answer is awaited (a minute after a message), the page asks its own mark this often instead (0.6 s since the second live test). */
export const CHAT_WAITING_EVERY_MS = 600;

export type WebChatDeps = {
  readonly db: Db;
  /** The app's one cookie writer (HttpOnly, SameSite=Lax, Secure in production). */
  readonly writeCookie: (reply: FastifyReply, name: string, value: string, o: { readonly path: string; readonly maxAgeSec: number }) => void;
  /** The visitor's message as a channel event — stored once and queued as any webhook's; 'refused' when the page is off or the workspace frozen. */
  readonly ingest: (e: InboundMessageEvent) => Promise<'new' | 'duplicate' | 'refused'>;
  readonly localeOf: (req: FastifyRequest) => Locale;
  /** Rule 197 — the shop's own site icon for the head; absent, the invoice logo or the first letter. */
  readonly siteIcon?: SiteIconReader;
};

/** Rule 197 — the window waits at most this long for a site's icon it has not read yet (then reads it for next time). */
export const SITE_ICON_WAIT_MS = 1500;

const nonce = (): string => randomBytes(18).toString('base64url');

/**
 * The widget's visitor (S7, on the business's own site): its handle comes with the request — in the frame's address,
 * and in the form — because a cookie inside another site's frame is a third-party cookie, which browsers refuse.
 * The handle is kept in that site's own storage by the widget, and nowhere else.
 */
function embeddedOf(req: FastifyRequest): string | null {
  const v = (req.query as { v?: unknown } | undefined)?.v ?? (req.body as { v?: unknown } | undefined)?.v;
  return typeof v === 'string' && VISITOR.test(v) ? v : null;
}
function visitorOf(req: FastifyRequest): string | null {
  const embedded = embeddedOf(req);
  if (embedded) return embedded;
  const v = parseCookies(req.headers.cookie)[CHAT_COOKIE];
  return v && VISITOR.test(v) ? v : null;
}
function giveVisitor(reply: FastifyReply, key: string, deps: WebChatDeps): string {
  const v = newVisitor();
  // This page's path only, for 180 days, 15552000 s (the registry and the privacy page say the same).
  deps.writeCookie(reply, CHAT_COOKIE, v, { path: `/chat/${key}`, maxAgeSec: 15552000 });
  return v;
}

const CSS = `
  main.chat-main { max-width:var(--measure-form); padding:var(--space-24) var(--space-16) var(--space-48); }
  .chat-win { background:var(--color-surface); border-radius:var(--radius-hero); box-shadow:var(--shadow-lift2); overflow:hidden; display:flex; flex-direction:column; }
  .chat-head { display:flex; align-items:center; gap:var(--space-12); padding:var(--space-16) var(--space-12) var(--space-16) var(--space-16); background:var(--color-surface); color:var(--color-ink);
    border-block-end:1px solid var(--color-border); }
  .chat-head h1 { margin:0; font-size:var(--font-size-base); line-height:var(--line-height-tight); color:inherit; font-weight:600; }
  .chat-head p { display:flex; align-items:center; gap:var(--space-8); margin:var(--space-4) 0 0; font-size:var(--font-size-caption); line-height:var(--line-height-tight); color:var(--color-ink-secondary); }
  .chat-head p.ok::before { content:""; flex:none; width:7px; height:7px; border-radius:var(--radius-chip); background:var(--color-ok); box-shadow:0 0 0 3px var(--color-ok-wash); }
  .chat-logo { flex:none; width:36px; height:36px; border-radius:var(--radius-control); background:var(--color-ink); color:var(--color-surface); display:flex; align-items:center; justify-content:center;
    font-size:var(--font-size-small); font-weight:600; overflow:hidden; }
  .chat-logo.pic { background:var(--color-surface); box-shadow:inset 0 0 0 1px var(--color-border); }
  .chat-logo img { width:100%; height:100%; object-fit:contain; }
  .chat-av { width:26px; height:26px; border-radius:var(--radius-control); font-size:var(--font-size-caption); }
  .chat-who-is { flex:1; min-width:0; }
  .chat-close { flex:none; display:flex; align-items:center; justify-content:center; width:44px; height:44px; padding:0; border:0; border-radius:var(--radius-chip); background:transparent; color:var(--color-ink); }
  .chat-close span { display:flex; align-items:center; justify-content:center; width:34px; height:34px; border-radius:var(--radius-chip); background:var(--color-paper); }
  .chat-close:hover span { background:var(--color-border); }
  .chat-body { padding:var(--space-16); background:var(--color-surface); }
  .chat-thread { margin:0; }
  .chat-empty { position:relative; margin:0 0 0 calc(26px + var(--space-8)); max-width:85%; width:fit-content; padding:var(--space-8) var(--space-12); border-radius:var(--radius-panel) var(--radius-panel) var(--radius-panel) var(--space-4);
    background:var(--color-paper); color:var(--color-ink); }
  .chat-lines { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-8); }
  .chat-line { max-width:85%; margin:0; padding:var(--space-8) var(--space-12); border-radius:var(--radius-panel) var(--radius-panel) var(--radius-panel) var(--space-4); background:var(--color-paper);
    white-space:pre-wrap; overflow-wrap:break-word; color:var(--color-ink); }
  .chat-line:not(.mine) { position:relative; margin-inline-start:calc(26px + var(--space-8)); }
  .chat-line > .chat-av, .chat-empty > .chat-av { position:absolute; inset-inline-start:calc(-26px - var(--space-8)); bottom:0; }
  .chat-line.mine { align-self:flex-end; background:var(--color-ink); color:var(--color-surface); border-radius:var(--radius-panel) var(--radius-panel) var(--space-4) var(--radius-panel); }
  .chat-who { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  .chat-state { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8); font-size:var(--font-size-caption); white-space:normal; opacity:.75; }
  .chat-line.failed { box-shadow:0 0 0 2px var(--color-warn); }
  .chat-line.failed .chat-state { color:var(--color-surface); opacity:1; }
  .chat-retry { min-height:44px; padding:0 var(--space-12); font:inherit; font-weight:600; background:var(--color-surface); color:var(--color-ink); border-radius:var(--radius-chip); }
  .chat-typing { position:relative; align-self:flex-start; margin:0 0 0 calc(26px + var(--space-8)); padding:0; list-style:none; }
  .chat-typing > .chat-av { position:absolute; inset-inline-start:calc(-26px - var(--space-8)); bottom:0; }
  .chat-dots { display:flex; align-items:center; gap:var(--space-4); height:36px; padding:0 var(--space-16);
    border-radius:var(--radius-panel) var(--radius-panel) var(--radius-panel) var(--space-4); background:var(--color-paper); }
  .chat-dots i { width:6px; height:6px; border-radius:var(--radius-chip); background:var(--color-ink-secondary); opacity:.35; }
  .chat-asks { display:flex; flex-direction:column; margin:var(--space-8) 0 0 calc(26px + var(--space-8)); border-radius:var(--radius-panel); background:var(--color-surface);
    border:1px solid var(--color-border); box-shadow:var(--shadow-lift1); overflow:hidden; }
  .chat-ask { margin:0; }
  .chat-ask + .chat-ask { border-block-start:1px solid var(--color-border); }
  .chat-ask button { display:flex; align-items:center; gap:var(--space-12); width:100%; min-height:48px; padding:var(--space-12) var(--space-12) var(--space-12) var(--space-16); border:0; border-radius:0;
    background:transparent; color:var(--color-ink); font:inherit; font-size:var(--font-size-small); font-weight:500; text-align:start; }
  .chat-ask button:hover { background:var(--color-paper); }
  .chat-ask button span { flex:1; }
  .chat-ask svg { flex:none; width:18px; height:18px; color:var(--color-ink); }
  .chat-close svg { width:18px; height:18px; }
  .chat-send svg { width:18px; height:18px; }
  :dir(rtl) .chat-ask svg, [dir=rtl] .chat-ask svg { transform:scaleX(-1); }
  .chat-again { margin:var(--space-8) 0 0; font-size:var(--font-size-small); }
  .chat-again a { display:inline-flex; align-items:center; min-height:44px; }
  .js .chat-again { display:none; }
  .chat-form { display:flex; flex-direction:column; gap:var(--space-8); padding:var(--space-8) var(--space-12) var(--space-4); background:var(--color-surface); }
  .chat-form p[role=alert] { margin:0; padding:0 var(--space-4); font-size:var(--font-size-small); }
  .chat-form label { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  .chat-pill { display:flex; align-items:flex-end; gap:var(--space-8); padding:calc(var(--space-4) / 2) calc(var(--space-4) / 2) calc(var(--space-4) / 2) var(--space-16); border-radius:var(--radius-hero);
    background:var(--color-paper); box-shadow:inset 0 0 0 1px var(--color-border); transition:box-shadow var(--motion-fast) var(--motion-ease); }
  .chat-pill:focus-within { box-shadow:inset 0 0 0 1.5px var(--color-ink); background:var(--color-surface); }
  .chat-form textarea { flex:1; min-width:0; min-height:44px; max-height:160px; overflow-y:auto; font:inherit; line-height:var(--line-height); padding:calc(var(--space-8) + var(--space-4) / 2) 0; box-sizing:border-box; border:0; background:transparent; color:var(--color-ink); resize:none; }
  /* the box shows focus on its pill edge (below), so the text field draws no glow of its own */
  .chat-form textarea:focus, .chat-form textarea:focus-visible { outline:none; box-shadow:none !important; }
  .chat-send { display:flex; }
  .chat-form button { min-height:44px; min-width:44px; padding:0; border:0; font:inherit; background:transparent; }
  .chat-send button { display:flex; align-items:center; justify-content:center; border-radius:var(--radius-chip); color:var(--color-surface); }
  .chat-send i { display:flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:var(--radius-chip); background:var(--color-ink);
    transition:opacity var(--motion-fast) var(--motion-ease); }
  .chat-form:has(textarea:placeholder-shown) .chat-send i { opacity:.25; }
  .chat-send button span { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  .chat-status { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  .chat-foot { margin:0; padding:var(--space-4) var(--space-16) var(--space-12); font-size:var(--font-size-caption); text-align:center; color:var(--color-ink-secondary); background:var(--color-surface); }
  .chat-foot a { color:inherit; }
  main.chat-main.framed { max-width:100%; height:100vh; height:100dvh; padding:0; }
  .framed .chat-win { height:100%; border-radius:0; box-shadow:none; }
  .framed .chat-body { flex:1; min-height:0; overflow:auto; position:relative; overscroll-behavior:contain; }
  body:has(> main.chat-main.framed) { overflow:hidden; overscroll-behavior:none; }
  .chat-line.mine { position:relative; }
  @keyframes chat-dot { 0%, 60%, 100% { opacity:.35; transform:none; } 30% { opacity:.9; transform:translateY(calc(-1 * var(--travel-nudge))); } }
  @media (prefers-reduced-motion:no-preference) {
    .chat-dots i { animation:chat-dot calc(var(--motion-max) * 5) ease-in-out infinite; }
    .chat-dots i:nth-child(2) { animation-delay:calc(var(--motion-step) * 4); }
    .chat-dots i:nth-child(3) { animation-delay:calc(var(--motion-step) * 8); }
  }
`;

/** Rule 197 — the window's three small drawings, from the one icon family: close (a chevron down), a one-tap question's arrow, send (an arrow up). */
const CHEVRON = icon('pick');
const ARROW = icon('go');
const SEND = icon('send');

/** A value placed in the script: JSON, and never able to close the script element. */
const js = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c');

/**
 * The page's one script. It asks only this page's own mark, and this page when the mark moved, and swaps the thread
 * (never the form: a draft stays as it is). A message goes by the form's own POST; while it travels it is shown as
 * sending, then sent, or not sent with a Try again that posts the same fields again — the same `n`, so a message
 * that did arrive is stored once. The next message gets a fresh `n` at once. Without the script none of this runs:
 * the form posts and the page comes back, as it always did. A first message's line shows once its conversation is
 * made (a moment after the post): until then it stays "Sent", and the page looks again after 2.5 s and 7 s.
 * The box is not stuck to the screen (a stuck block covers whatever scrolls under it): when the thread changes above
 * it and the box is on screen, the page scrolls by what the change moved it, so the box stays where the reader has it.
 */
function script(l: Locale, key: string, business: string, embed: string | null, framed = false): string {
  const say = {
    you: t(l, 'chat.you'), sending: t(l, 'chat.sending'), sent: t(l, 'chat.sent'), failed: t(l, 'chat.failed'),
    retry: t(l, 'chat.retry'), fresh: t(l, 'chat.fresh', { business }),
  };
  const v = embed ? `?v=${embed}` : '';
  const w = embed && framed ? '&w=1' : '';
  return `<script>(function(){var S=${js(say)},self=${js(`/chat/${key}${v}${w}`)},u=${js(`/chat/${key}/mark${v}`)},E=${CHAT_EVERY_MS},Q=${CHAT_WAITING_EVERY_MS};
document.documentElement.classList.add('js');
var f=document.querySelector('form.chat-form'),th=document.getElementById('chat-thread'),st=document.getElementById('chat-status');
if(!f||!th)return;var B=document.querySelector('main.framed .chat-body');if(B)B.scrollTop=B.scrollHeight;var waitTill=0,dots=null,m=th.getAttribute('data-mark')||'0',busy=false,out=[];
function say(x){st.textContent='';setTimeout(function(){st.textContent=x;},50);}
function mine(x){var n=0,ls=th.querySelectorAll('li.chat-line.mine:not(.pending) > div');for(var i=0;i<ls.length;i++)if(ls[i].textContent===x)n++;return n;}
function theirs(){return th.querySelectorAll('li.chat-line:not(.mine)').length;}
function list(){var o=th.querySelector('ol.chat-lines');if(!o){th.textContent='';o=document.createElement('ol');o.className='chat-lines';th.appendChild(o);}return o;}
function fresh(){var a=new Uint8Array(18),c='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',s='';crypto.getRandomValues(a);for(var i=0;i<a.length;i++)s+=c[a[i]&63];return s;}
function near(){if(B)return B.scrollTop+B.clientHeight>=B.scrollHeight-160;return window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-160;}
function show(p,state,why){hold(function(){p.state=state;p.li.className='chat-line mine pending'+(state==='failed'?' failed':'');var s=p.li.querySelector('.chat-state');s.textContent='';
var w=document.createElement('span');w.textContent=state==='sending'?S.sending:state==='sent'?S.sent:(why||S.failed);s.appendChild(w);
if(state==='failed'){var b=document.createElement('button');b.type='button';b.className='chat-retry';b.textContent=S.retry;b.addEventListener('click',function(){f.querySelector('textarea').focus({preventScroll:true});go(p);});s.appendChild(b);}});}
function swap(doc){var nt=doc&&doc.getElementById('chat-thread');if(!nt)return false;var before=theirs(),low=near();
var kept=hold(function(){th.innerHTML=nt.innerHTML;m=nt.getAttribute('data-mark')||m;th.setAttribute('data-mark',m);
out=out.filter(function(p){return !(p.state==='sent'&&mine(p.text)>p.had);});
for(var i=0;i<out.length;i++)list().appendChild(out[i].li);});
if(theirs()>before){say(S.fresh);waitTill=0;}typing();var last=th.querySelector('li.chat-line:last-child');if(!kept&&low&&last){if(B)down();else last.scrollIntoView({block:'nearest'});}return true;}
function down(){if(B)B.scrollTop=B.scrollHeight;}
function hold(fn){if(B){fn();return false;}var ta=f.querySelector('textarea'),y=ta.getBoundingClientRect().top,seen=y<window.innerHeight&&y+ta.offsetHeight>0;fn();
if(seen){var d=ta.getBoundingClientRect().top-y;if(d)window.scrollBy(0,d);}return seen;}
function page(r){return r.text().then(function(h){return new DOMParser().parseFromString(h,'text/html');});}
function look(){if(busy)return;busy=true;fetch(self,{credentials:'same-origin',cache:'no-store'}).then(function(r){return r.ok?page(r):null;}).then(function(d){busy=false;if(d)swap(d);}).catch(function(){busy=false;});}
function go(p){show(p,'sending');say(S.sending);
fetch(f.action,{method:'POST',body:p.body,credentials:'same-origin',cache:'no-store'}).then(function(r){
if(r.ok)return page(r).then(function(d){show(p,'sent');say(S.sent);swap(d);if(theirs()<=p.th)waitFor();if(out.indexOf(p)>=0){setTimeout(look,2500);setTimeout(look,7000);}});
if(r.status===422)return page(r).then(function(d){var a=d.querySelector('p[role=alert]');show(p,'failed',a?a.textContent:'');say(a?a.textContent:S.failed);});
show(p,'failed');say(S.failed);}).catch(function(){show(p,'failed');say(S.failed);});}
f.addEventListener('submit',function(e){var ta=f.querySelector('textarea'),x=ta.value.trim();if(!x||!window.fetch||!window.DOMParser||!window.crypto)return;e.preventDefault();
var body=new URLSearchParams(new FormData(f)),li=document.createElement('li'),who=document.createElement('span'),d=document.createElement('div'),s=document.createElement('span');
who.className='chat-who';who.textContent=S.you;d.dir='auto';d.textContent=x;s.className='chat-state';li.appendChild(who);li.appendChild(d);li.appendChild(s);
var p={li:li,body:body,text:x,had:mine(x),th:theirs(),state:''};out.push(p);hold(function(){list().appendChild(li);show(p,'sending');});down();ta.value='';grow();var qs=document.querySelector('.chat-asks');if(qs)qs.parentNode.removeChild(qs);f.querySelector('input[name=n]').value=fresh();
go(p);});
function typing(){if(Date.now()>=waitTill){if(dots&&dots.parentNode)dots.parentNode.removeChild(dots);return;}if(!dots){dots=document.createElement('li');dots.className='chat-typing';dots.setAttribute('aria-hidden','true');var hm=document.querySelector('.chat-head .chat-logo');if(hm){var av=hm.cloneNode(true);av.classList.add('chat-av');dots.appendChild(av);}var bu=document.createElement('span');bu.className='chat-dots';bu.innerHTML='<i></i><i></i><i></i>';dots.appendChild(bu);}if(!dots.parentNode){var lo=near();list().appendChild(dots);if(lo)down();}}
function quick(){typing();if(Date.now()>=waitTill)return;fetch(u,{credentials:'same-origin',cache:'no-store'}).then(function(r){return r.ok?r.text():m}).then(function(n){if(n!==m)look();}).catch(function(){});setTimeout(quick,Q);}
function waitFor(){var on=Date.now()<waitTill;waitTill=Date.now()+60000;typing();if(!on)setTimeout(quick,Q);setTimeout(function(){look();typing();},60500);}
var asks=document.querySelectorAll('form.chat-ask');for(var i=0;i<asks.length;i++)asks[i].addEventListener('submit',function(e){var t=this.querySelector('input[name=text]').value;e.preventDefault();var ta=f.querySelector('textarea');ta.value=t;var box=document.querySelector('.chat-asks');if(box)box.parentNode.removeChild(box);if(f.requestSubmit)f.requestSubmit();else f.submit();});
var tx=f.querySelector('textarea');function grow(){tx.style.height='auto';tx.style.height=Math.min(tx.scrollHeight,160)+'px';}tx.addEventListener('input',grow);
f.querySelector('textarea').addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(this.value.trim()){if(f.requestSubmit)f.requestSubmit();else f.submit();}}});
window.addEventListener('message',function(e){var q=e.source===parent&&e.data?e.data.nomiChatPage:null;if(typeof q!=='string'||q.charAt(0)!=='/'||q.length>200)return;var pi=f.querySelector('input[name=p]');if(pi)pi.value=q;});
var cl=document.querySelector('[data-close]');if(cl)cl.addEventListener('click',function(){try{parent.postMessage('nomi-chat-close','*')}catch(e){}});
setInterval(function(){if(document.hidden)return;fetch(u,{credentials:'same-origin',cache:'no-store'}).then(function(r){return r.ok?r.text():m}).then(function(n){if(n!==m)look();}).catch(function(){});},E);})();</script>`;
}

/** Rule 173 — what the page draws from the owner's look: the colour, the first line and the one-tap questions. */
export type ChatPageLook = {
  readonly tone: string | null; readonly greeting: string | null; readonly questions: readonly string[];
  /** The business's logo's address on this page (same origin), or null: then the name's first letter. */
  readonly logo: string | null;
};
const NO_LOOK: ChatPageLook = { tone: null, greeting: null, questions: [], logo: null };

/**
 * Rule 173 — a colour the owner picked, drawn (where, since rule 197: below). Written as plain
 * rules with the colour itself (a validated #rrggbb, never a custom property: the page owns no token for a business's
 * colour), and the words on it light or dark, whichever reads.
 */
function toneCss(tone: string | null): string {
  if (!tone || !/^#[0-9a-f]{6}$/.test(tone)) return '';
  const words = inkOn(tone) === 'light' ? 'var(--color-surface)' : 'var(--color-ink)';
  // Rule 197 — the colour sits only where the customer acts or wrote: their own bubbles, the send button, the shop's
  // mark (when it has no logo) and the one-tap questions' arrows. The window itself stays white.
  return `\n  .chat-line.mine, .chat-send i, .chat-logo:not(.pic) { background:${tone}; color:${words}; }\n  .chat-ask svg { color:${tone}; }`;
}

export function renderChatPage(o: {
  readonly locale: Locale; readonly key: string; readonly business: string; readonly lines: readonly ChatLine[];
  readonly mark: string; readonly now: Date; readonly notice?: 'off' | 'tooLong' | null;
  /** The widget's visitor, when the page is inside the business's own site (no cookie: the handle travels). */
  readonly embed?: string | null;
  /** Rule 173 — inside the button's window on the business's own site: the whole frame, and a close. */
  readonly framed?: boolean;
  readonly look?: ChatPageLook;
  /** Rule 179 — the shop's page the window was opened on (the widget sends its path): carried by each message. */
  readonly pagePath?: string | null;
}): string {
  const l = o.locale;
  const embed = o.embed ?? null;
  const look = o.look ?? NO_LOOK;
  const framed = o.framed === true && embed !== null;
  const q = embed ? `?v=${esc(embed)}${framed ? '&amp;w=1' : ''}` : '';
  const self = `/chat/${esc(o.key)}${q}`;
  // Rule 197 — the shop's small mark beside what the shop said (its logo, or its first letter), as on the head.
  const initial = [...o.business.trim()][0] ?? '';
  const mark = (cls: string) => look.logo
    ? `<span class="chat-logo pic ${cls}" aria-hidden="true"><img src="${esc(look.logo)}" alt="" /></span>`
    : `<span class="chat-logo ${cls}" aria-hidden="true">${esc(initial.toLocaleUpperCase(l))}</span>`;
  const line = (x: ChatLine, i: number) => `<li class="chat-line${x.mine ? ' mine' : ''}"${i === o.lines.length - 1 ? ' id="latest"' : ''}>${x.mine ? '' : mark('chat-av')}<span class="chat-who">${esc(x.mine ? t(l, 'chat.you') : o.business)} · ${esc(show.when(l, x.at, o.now))}</span><div dir="auto">${esc(x.text)}</div></li>`;
  const notice = o.notice ? `<p role="alert">${esc(t(l, o.notice === 'off' ? 'chat.off' : 'chat.tooLong'))}</p>` : '';
  const pageField = framed && o.pagePath ? `<input type="hidden" name="p" value="${esc(o.pagePath)}" />` : '';
  const hidden = (n: string) => `<input type="hidden" name="n" value="${esc(n)}" />${embed ? `<input type="hidden" name="v" value="${esc(embed)}" />` : ''}${framed ? '<input type="hidden" name="w" value="1" />' : ''}${pageField}`;
  // Rule 173 — the head is the business's: its logo (or the first letter of its name) and its name; nothing says Nomi.
  const logo = mark('chat-mark');
  const head = `<header class="chat-head">${logo}<div class="chat-who-is"><h1><bdi>${esc(o.business)}</bdi></h1><p class="ok">${esc(t(l, 'chat.lede', { business: o.business }))}</p></div>${framed ? `<button class="chat-close" type="button" data-close aria-label="${esc(t(l, 'webChat.close'))}"><span>${CHEVRON}</span></button>` : ''}</header>`;
  const first = look.greeting ?? t(l, framed ? 'webChat.hello' : 'chat.empty');
  // The one-tap questions: before the first message only. Each is its own small form, so they work with no script.
  const asks = !o.lines.length && look.questions.length
    ? `<div class="chat-asks">${look.questions.map((x) => `<form class="chat-ask" method="post" action="/chat/${esc(o.key)}">${hidden(nonce())}<input type="hidden" name="text" value="${esc(x)}" /><button type="submit"><span dir="auto">${esc(x)}</span>${ARROW}</button></form>`).join('')}</div>` : '';
  const body = `<div class="chat-win">${head}
    <div class="chat-body">
    <div class="chat-thread" id="chat-thread" data-mark="${esc(o.mark)}">${o.lines.length ? `<ol class="chat-lines">${o.lines.map(line).join('')}</ol>` : `<p class="chat-empty" dir="auto">${mark('chat-av')}${esc(first)}</p>`}</div>
    ${asks}
    <p class="chat-again"><a href="${self}#latest">${esc(t(l, 'chat.refresh'))}</a></p>
    </div>
    <p class="chat-status" id="chat-status" role="status" aria-live="polite"></p>
    <form class="chat-form" method="post" action="/chat/${esc(o.key)}">
      ${notice}<input type="hidden" name="n" value="${esc(nonce())}" />${embed ? `\n      <input type="hidden" name="v" value="${esc(embed)}" />` : ''}${framed ? '\n      <input type="hidden" name="w" value="1" />' : ''}${pageField}
      <label for="chat-text">${esc(t(l, 'chat.label'))}</label>
      <div class="chat-pill"><textarea id="chat-text" name="text" required maxlength="${MAX}" dir="auto" rows="1" placeholder="${esc(t(l, 'webChat.placeholder'))}"></textarea>
      <div class="chat-send"><button type="submit"><i>${SEND}</i><span>${esc(t(l, 'chat.send'))}</span></button></div></div>
    </form>
    <p class="chat-foot">${esc(t(l, 'chat.kept', { business: o.business }))} <a href="/privacy"${embed ? ' target="_blank" rel="noopener"' : ''}>${esc(t(l, 'chat.privacy'))}</a></p>
    </div>
    ${script(l, o.key, o.business, embed, framed)}`;
  return publicFrame({ locale: l, title: t(l, 'chat.title', { business: o.business }), body, noindex: true, extraCss: CSS + toneCss(look.tone), mainClass: framed ? 'chat-main framed' : 'chat-main' });
}

export function mountWebChat(app: FastifyInstance, deps: WebChatDeps): void {
  const perCaller = makeThrottle({ max: 30, windowMs: 60_000 });
  const page = async (req: FastifyRequest, reply: FastifyReply, notice: 'off' | 'tooLong' | null = null) => {
    const key = (req.params as { key: string }).key;
    const locale = deps.localeOf(req);
    const bid = await chatPageBusiness(deps.db, key);
    const send = (status: number, html: string, ancestors = "'self'") => reply.code(status).type('text/html; charset=utf-8')
      .header('cache-control', 'no-store').header('referrer-policy', 'no-referrer').header('x-robots-tag', 'noindex, nofollow')
      .header('content-security-policy', `frame-ancestors ${ancestors}`).send(html);
    // Block 8 (F42) — a chat link that does not work says what may have happened and how to reach the business anyway;
    // like every other 404 here, it names no business (it would say that the page had existed).
    if (!bid) return send(404, publicFrame({ locale, title: t(locale, 'chat.gone'), noindex: true, extraCss: PUBLIC_TOP_CSS,
      body: `${publicTop(locale, '/site', null)}<h1>${esc(t(locale, 'chat.gone'))}</h1><p>${esc(t(locale, 'chat.goneNext'))}</p>` }));
    const embed = embeddedOf(req);
    const framed = embed !== null && ((req.query as { w?: unknown } | undefined)?.w ?? (req.body as { w?: unknown } | undefined)?.w) === '1';
    const visitor = visitorOf(req) ?? giveVisitor(reply, key, deps);
    const { business, lines, mark, look, logo } = await withTenantTx(deps.db, bid, async (tx) => {
      // Rule 179 — the chat is open: a reply written now is seen here, not mailed.
      await noteSeen(tx, bid, visitor);
      return {
        business: await businessName(tx, bid), lines: await visitorLines(tx, bid, visitor), mark: await visitorMark(tx, bid, visitor),
        look: await loadLook(tx, bid), logo: await chatLogo(tx, bid),
      };
    });
    // Rule 197 — the site's own icon first (the owner: "stick to the favicon"), then the invoice logo, then the letter.
    const icon = look.siteUrl && deps.siteIcon ? await deps.siteIcon.get(look.siteUrl, SITE_ICON_WAIT_MS) : null;
    const logoAt = icon ? `s${icon.at}` : logo ? String(logo.at.getTime()) : null;
    const pagePath = cleanPagePath((req.query as { p?: unknown } | undefined)?.p ?? (req.body as { p?: unknown } | undefined)?.p);
    return send(notice ? 422 : 200, renderChatPage({
      locale, key, business, lines, mark, now: new Date(), notice, embed, framed, pagePath,
      look: { tone: look.tone, greeting: look.greeting, questions: look.questions, logo: logoAt ? `/chat/${key}/logo?at=${logoAt}` : null },
    }), frameAncestors(look.siteHosts));
  };

  app.get('/chat/:key', async (req, reply) => page(req, reply));

  app.get('/chat/:key/mark', async (req, reply) => {
    const key = (req.params as { key: string }).key;
    const bid = await chatPageBusiness(deps.db, key);
    const visitor = visitorOf(req);
    if (!bid || !visitor) return reply.code(404).header('cache-control', 'no-store').send('');
    return reply.type('text/plain; charset=utf-8').header('cache-control', 'no-store')
      .send(await withTenantTx(deps.db, bid, async (tx) => { await noteSeen(tx, bid, visitor); return visitorMark(tx, bid, visitor); }));
  });

  app.post('/chat/:key', async (req, reply) => {
    const key = (req.params as { key: string }).key;
    if (!CHAT_KEY.test(key)) return page(req, reply);
    if (!perCaller.allow(callerKey(req.headers['x-forwarded-for'], req.ip), Date.now())) return reply.code(429).send('');
    const b = (req.body ?? {}) as { text?: unknown; n?: unknown; w?: unknown };
    const text = typeof b.text === 'string' ? b.text.trim() : '';
    if (!text || text.length > MAX) return page(req, reply, 'tooLong');
    const visitor = visitorOf(req) ?? giveVisitor(reply, key, deps);
    const n = typeof b.n === 'string' && NONCE.test(b.n) ? b.n : nonce();
    const id = `wc:${visitor.slice(0, 8)}:${n}`;
    const embed = embeddedOf(req);
    const framed = embed !== null && b.w === '1';
    // Rule 179 — the shop's page they wrote from, for the team's brief (the path only). Rule 193 — noted BEFORE the
    // message goes in, so the turn that answers it knows the page the customer is looking at.
    const path = framed ? cleanPagePath((b as { p?: unknown }).p) : null;
    if (path !== null) {
      const bid = await chatPageBusiness(deps.db, key);
      if (bid) await withTenantTx(deps.db, bid, (tx) => notePage(tx, bid, visitor, path));
    }
    const r = await deps.ingest({
      kind: 'message', eventId: id, dedupKey: id, waId: visitor, profileName: null, phoneNumberId: key,
      occurredAt: new Date(), messageType: 'text', received: 'text', text, mediaId: null,
    });
    if (r === 'refused') return page(req, reply, 'off');
    const back = path !== null ? `&p=${encodeURIComponent(path)}` : '';
    return reply.redirect(`/chat/${key}${embed ? `?v=${embed}${framed ? `&w=1${back}` : ''}` : ''}#latest`, 303);
  });

  // The widget: one line on the business's own site draws a button that opens this page in a frame (rule 173: in the
  // owner's corner, on the site's own names only, with a hello after the owner's seconds).
  app.get('/chat/:key/widget.js', async (req, reply) => {
    const key = (req.params as { key: string }).key;
    const bid = await chatPageBusiness(deps.db, key);
    if (!bid) return reply.code(404).header('cache-control', 'no-store').send('');
    const locale = deps.localeOf(req);
    const look = await withTenantTx(deps.db, bid, (tx) => loadLook(tx, bid));
    // Rule 199 — a hard refresh asks past the cache (Cache-Control or Pragma no-cache; a normal refresh does not): this
    // script then starts the visitor fresh, and is never kept, so the next page of the visit keeps the new chat.
    const askedPastCache = (h: unknown) => typeof h === 'string' && /no-cache/i.test(h);
    const fresh = askedPastCache(req.headers['cache-control']) || askedPastCache(req.headers['pragma']);
    return reply.type('text/javascript; charset=utf-8').header('cache-control', fresh ? 'no-store' : 'public, max-age=300')
      .send(widgetScript(key, { fresh,
        label: t(locale, 'chat.open'), closeLabel: t(locale, 'webChat.close'), corner: look.corner,
        helloAfter: look.helloAfter, hello: look.greeting ?? t(locale, 'webChat.hello'), hosts: look.siteHosts,
      }));
  });

  // Rule 173 — the business's logo in the chat's head: since rule 197 its own site's icon when one was read, else the
  // one it gave its invoices (0275). Its address carries when it changed, so it is kept a day; nothing else is served.
  app.get('/chat/:key/logo', async (req, reply) => {
    const key = (req.params as { key: string }).key;
    const bid = await chatPageBusiness(deps.db, key);
    const logo = bid ? await withTenantTx(deps.db, bid, async (tx) => {
      const site = (await loadLook(tx, bid)).siteUrl;
      const icon = site && deps.siteIcon ? deps.siteIcon.known(site) : null;
      return icon ? { type: icon.type, bytes: icon.bytes } : chatLogo(tx, bid);
    }) : null;
    if (!logo) return reply.code(404).header('cache-control', 'no-store').send('');
    return reply.type(logo.type).header('cache-control', 'public, max-age=86400').header('x-content-type-options', 'nosniff')
      .header('content-security-policy', "default-src 'none'; sandbox").send(logo.bytes);
  });
}

/** Rule 173 — who may frame the chat page: the site's own names when the owner gave them; any site otherwise. */
export function frameAncestors(hosts: readonly string[]): string {
  const ok = hosts.filter((h) => /^[a-z0-9.-]+$/.test(h));
  return ok.length ? `'self' ${ok.map((h) => `https://${h}`).join(' ')}` : '*';
}
