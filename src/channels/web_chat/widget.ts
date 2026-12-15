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
};

export const SEAL_MARK = (fill: string, size = 30): string => `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true" focusable="false"><path fill="${fill}" fill-rule="evenodd" d="${MARK_GEOMETRY.small.seal}"/><path fill="${fill}" fill-rule="evenodd" d="${MARK_GEOMETRY.small.coin}"/></svg>`;
const MARK = SEAL_MARK("#171717");

export function widgetScript(key: string, o: WidgetOptions): string {
  const j = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');
  const side = o.corner === 'left' ? 'left' : 'right';
  return `(function(){var me=document.currentScript;if(!me||window.__nomiChat)return;window.__nomiChat=1;
var H=${j(o.hosts)},h=location.hostname.toLowerCase().replace(/\\.$/,'');if(H.length&&H.indexOf(h)<0)return;
var o=new URL(me.src).origin,k=${j(key)},s='nomi_chat_'+k,v=null,side=${j(side)};
try{v=localStorage.getItem(s)}catch(e){}
if(!v||!/^[A-Za-z0-9_-]{32}$/.test(v)){var a=new Uint8Array(24);crypto.getRandomValues(a);v=btoa(String.fromCharCode.apply(null,a)).replace(/[+]/g,'-').replace(/[/]/g,'_');try{localStorage.setItem(s,v)}catch(e){}}
var st=document.createElement('style');st.textContent='.nomi-chat-b{position:fixed;'+side+':20px;bottom:20px;width:60px;height:60px;border-radius:18px;border:1px solid #e4e4e1;background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:2147483646;box-shadow:0 8px 24px rgba(0,0,0,.16);padding:0;transition:transform .15s}'
+'.nomi-chat-b:hover{transform:translateY(-1px)}.nomi-chat-b:focus-visible{outline:2px solid #171717;outline-offset:3px}'
+'.nomi-chat-f{position:fixed;'+side+':20px;bottom:92px;width:380px;max-width:calc(100vw - 40px);height:min(640px,calc(100vh - 120px));border:0;border-radius:20px;background:#fff;z-index:2147483647;box-shadow:0 16px 48px rgba(0,0,0,.22)}'
+'.nomi-chat-n{position:fixed;'+side+':20px;bottom:92px;max-width:260px;background:#fff;color:#171717;border-radius:14px;padding:12px 36px 12px 14px;font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.14);z-index:2147483646;cursor:pointer}'
+'.nomi-chat-n button{position:absolute;top:6px;right:6px;width:28px;height:28px;border:0;background:none;color:#5e5e5a;font-size:16px;cursor:pointer;border-radius:50%}'
+'@media (max-width:480px){.nomi-chat-f{inset:0;width:100%;max-width:none;height:100%;border-radius:0}}'
+'@media (prefers-reduced-motion:reduce){.nomi-chat-b{transition:none}}';
document.head.appendChild(st);
var b=document.createElement('button'),f=null,n=null,lp='';b.type='button';b.className='nomi-chat-b';b.setAttribute('aria-label',${j(o.label)});b.setAttribute('aria-expanded','false');b.innerHTML=${j(MARK)};
function shut(){if(!f)return;f.remove();f=null;b.setAttribute('aria-expanded','false');b.focus()}
function open(){if(n){n.remove();n=null}if(f){shut();return}f=document.createElement('iframe');f.className='nomi-chat-f';
lp=location.pathname.slice(0,200);f.src=o+'/chat/'+k+'?v='+encodeURIComponent(v)+'&w=1&p='+encodeURIComponent(lp);f.title=${j(o.label)};
f.setAttribute('allow','clipboard-write');document.body.appendChild(f);b.setAttribute('aria-expanded','true')}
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
