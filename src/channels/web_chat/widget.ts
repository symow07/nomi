import { MARK_GEOMETRY } from '../../core/owner/brand.js';

/**
 * S7, rule 173 — THE WIDGET, as the business's site runs it. It draws one button in the corner the owner chose,
 * carrying Nomi's mark in black (the owner, 2026-12-12: "add Nomi's logo, but instead of the magenta, make it
 * black"); pressed, it opens the business's chat page in a frame, from the same address the script came from. The
 * window itself is the business's: its name, its logo, its colour (the page draws it).
 *
 *   · The visitor's handle is made once, in the visitor's own browser, and kept in that site's storage — never a
 *     cookie of Nomi's on someone else's site.
 *   · It appears only on the site's own names when the owner gave the site's address (`hosts`); the chat page also
 *     refuses any other framing site (frame-ancestors).
 *   · A small hello beside the button after the owner's number of seconds, once per visit (the browser's session
 *     storage); closed with its ×, never again that visit.
 *   · On a phone the window takes the whole screen; Escape, the button, or the window's own close (a message from
 *     the frame, accepted only from the frame's own origin) closes it.
 *   · The page's path travels to the frame, so the conversation can know which page the customer was on.
 * Nothing else is read, sent or loaded.
 *
 * Its styles are written out: it draws on the business's own page, where none of Nomi's design tokens exist, so it
 * cannot draw from them (the rule that pages draw only from the tokens is about Nomi's own pages, src/api/web).
 */
export type WidgetOptions = {
  readonly label: string;
  readonly closeLabel: string;
  readonly corner: 'right' | 'left';
  /** Seconds before the hello note; null = never. */
  readonly helloAfter: number | null;
  readonly hello: string;
  readonly hosts: readonly string[];
  /** Rule 199: this script answers a hard refresh (the browser asked past its cache), so the visitor starts fresh. */
  readonly fresh?: boolean;
};

export const SEAL_MARK = (fill: string, size = 30): string => `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true" focusable="false"><path fill="${fill}" fill-rule="evenodd" d="${MARK_GEOMETRY.small.seal}"/><path fill="${fill}" fill-rule="evenodd" d="${MARK_GEOMETRY.small.coin}"/></svg>`;
const MARK = SEAL_MARK("#171717", 26);
/** Rule 197 — while the window is open the button shows a chevron down: pressing it again closes. */
const SHUT = '<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true" focusable="false"><path d="m5 8 5 5 5-5" fill="none" stroke="#171717" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * Rule 199: the visitor's handle lives in the site's sessionStorage, not localStorage. The conversation stays while
 * the visitor moves between pages in one visit and on a normal refresh; a hard refresh, or a visitor who closes the tab
 * or browser and comes back, starts fresh (the shop keeps the old conversation in its Inbox). A handle left in localStorage by an older script is removed.
 */
export function widgetScript(key: string, o: WidgetOptions): string {
  const j = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');
  const side = o.corner === 'left' ? 'left' : 'right';
  return `(function(){var me=document.currentScript;if(!me||window.__nomiChat)return;window.__nomiChat=1;
var H=${j(o.hosts)},h=location.hostname.toLowerCase().replace(/\\.$/,'');if(H.length&&H.indexOf(h)<0)return;
var o=new URL(me.src).origin,k=${j(key)},s='nomi_chat_'+k,v=null,side=${j(side)};
try{localStorage.removeItem(s)}catch(e){}if(!${o.fresh ? 'true' : 'false'})try{v=sessionStorage.getItem(s)}catch(e){}
if(!v||!/^[A-Za-z0-9_-]{32}$/.test(v)){var a=new Uint8Array(24);crypto.getRandomValues(a);v=btoa(String.fromCharCode.apply(null,a)).replace(/[+]/g,'-').replace(/[/]/g,'_');try{sessionStorage.setItem(s,v)}catch(e){}}
var st=document.createElement('style');st.textContent='.nomi-chat-b{position:fixed;'+side+':24px;bottom:24px;width:56px;height:56px;border-radius:17px;border:0;background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:2147483646;box-shadow:0 0 0 1px rgba(0,0,0,.07),0 2px 4px rgba(0,0,0,.08),0 12px 28px -6px rgba(0,0,0,.28);padding:0;transition:transform .2s cubic-bezier(.2,.8,.2,1)}'
+'.nomi-chat-b:hover{transform:translateY(-2px)}.nomi-chat-b:active{transform:scale(.96)}.nomi-chat-b:focus-visible{outline:2px solid #171717;outline-offset:3px}'
+'.nomi-chat-f{position:fixed;'+side+':24px;bottom:96px;width:384px;max-width:calc(100vw - 48px);height:min(640px,calc(100vh - 120px));border:0;border-radius:24px;background:#fff;z-index:2147483647;box-shadow:0 0 0 1px rgba(0,0,0,.08),0 2px 6px rgba(0,0,0,.06),0 30px 70px -14px rgba(0,0,0,.35);transform-origin:bottom '+side+';animation:nomi-chat-in .22s cubic-bezier(.2,.8,.2,1)}'
+'@keyframes nomi-chat-in{from{opacity:0;transform:translateY(8px) scale(.98)}}'
+'.nomi-chat-n{position:fixed;'+side+':24px;bottom:96px;max-width:280px;background:#fff;color:#171717;border-radius:18px;padding:14px 40px 14px 16px;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 0 0 1px rgba(0,0,0,.06),0 12px 32px -8px rgba(0,0,0,.25);z-index:2147483646;cursor:pointer;animation:nomi-chat-in .22s cubic-bezier(.2,.8,.2,1)}'
+'.nomi-chat-n button{position:absolute;top:7px;right:7px;width:28px;height:28px;border:0;background:none;color:#5e5e5a;font-size:16px;cursor:pointer;border-radius:50%}'
+'@media (max-width:480px){.nomi-chat-f{inset:0;width:100%;max-width:none;height:100%;border-radius:0}}'
+'@media (prefers-reduced-motion:reduce){.nomi-chat-b{transition:none}.nomi-chat-f,.nomi-chat-n{animation:none}}';
document.head.appendChild(st);
var b=document.createElement('button'),f=null,n=null,lp='';b.type='button';b.className='nomi-chat-b';b.setAttribute('aria-label',${j(o.label)});b.setAttribute('aria-expanded','false');b.innerHTML=${j(MARK)};
function shut(){if(!f)return;f.remove();f=null;b.innerHTML=${j(MARK)};b.setAttribute('aria-expanded','false');b.focus()}
function open(){if(n){n.remove();n=null}if(f){shut();return}f=document.createElement('iframe');f.className='nomi-chat-f';
lp=location.pathname.slice(0,200);f.src=o+'/chat/'+k+'?v='+encodeURIComponent(v)+'&w=1&p='+encodeURIComponent(lp);f.title=${j(o.label)};
f.setAttribute('allow','clipboard-write');document.body.appendChild(f);b.innerHTML=${j(SHUT)};b.setAttribute('aria-expanded','true')}
b.onclick=open;
window.addEventListener('message',function(e){if(e.origin===o&&e.data==='nomi-chat-close')shut()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&f)shut()});
setInterval(function(){if(!f||!f.contentWindow)return;var q=location.pathname.slice(0,200);if(q===lp)return;lp=q;try{f.contentWindow.postMessage({nomiChatPage:q},o)}catch(e){}},1000);
document.body.appendChild(b);
var w=${j(o.helloAfter)},said='nomi_chat_hello_'+k;
if(w){var seen=null;try{seen=sessionStorage.getItem(said)}catch(e){}
if(!seen)setTimeout(function(){if(f)return;try{sessionStorage.setItem(said,'1')}catch(e){}
n=document.createElement('div');n.className='nomi-chat-n';n.setAttribute('role','status');var t=document.createElement('span');t.textContent=${j(o.hello)};n.appendChild(t);
var x=document.createElement('button');x.type='button';x.setAttribute('aria-label',${j(o.closeLabel)});x.textContent='\\u00d7';x.onclick=function(e){e.stopPropagation();n.remove();n=null};n.appendChild(x);
n.onclick=open;document.body.appendChild(n)},w*1000)}})();`;
}
