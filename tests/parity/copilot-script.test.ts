import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { COPILOT_SCRIPT } from '../../src/api/web/copilotScript.js';

/** A DOM stand-in exercises the actual shipped script, including asynchronous validation. */
class Element {
  styleValues: Record<string,string> = {};
  style = {setProperty:(k:string,v:string)=>{this.styleValues[k]=v;},removeProperty:(k:string)=>{delete this.styleValues[k];}};
  getBoundingClientRect() { return {height:358,top:610.5}; }
  attrs: Record<string,string>; children: Element[] = []; parent: Element | null = null; form: Element | null = null;
  value = ''; textContent = ''; hidden = false; isConnected = true; action = ''; name = '';
  scrollTop = 0; scrollLeft = 0; selectionStart = 0; selectionEnd = 0; selectionDirection = 'none'; events: string[] = []; focused = false;
  constructor(attrs: Record<string,string> = {}, readonly tag = 'div') { this.attrs = attrs; }
  add(...children: Element[]) { children.forEach((c) => { this.children.push(c); c.parent = this; }); return this; }
  getAttribute(k:string) { return this.attrs[k] ?? null; }
  hasAttribute(k:string) { return k in this.attrs; }
  setAttribute(k:string,v:string) { this.attrs[k] = v; }
  removeAttribute(k:string) { delete this.attrs[k]; }
  contains(c:Element):boolean { return c === this || this.children.some(x => x.contains(c)); }
  matches(s:string):boolean {
    if (s.includes(',')) return s.split(',').some(x => this.matches(x.trim()));
    if (s[0] === '.') return (this.attrs['class'] || '').split(' ').includes(s.slice(1));
    if (s[0] === '#') return this.attrs['id'] === s.slice(1);
    const m = /^(\w+)?\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(s);
    return !!m && (!m[1] || this.tag === m[1]) && this.hasAttribute(m[2]!) && (m[3] === undefined || this.getAttribute(m[2]!) === m[3]);
  }
  querySelectorAll(s:string):Element[] { return this.children.flatMap(c => [...(c.matches(s) ? [c] : []), ...c.querySelectorAll(s)]); }
  querySelector(s:string) { return this.querySelectorAll(s)[0] ?? null; }
  closest(s:string):Element|null { return this.matches(s) ? this : this.parent?.closest(s) ?? null; }
  focus() { this.focused = true; }
  setSelectionRange(a:number,b:number,d='none') { this.selectionStart=a;this.selectionEnd=b;this.selectionDirection=d; }
  dispatchEvent(e:{type:string}) { this.events.push(e.type); return true; }
  replaceChildren(c:Element) { this.children=[];this.add(c); }
}
const flush = async () => { for (let i=0;i<12;i++) await Promise.resolve(); };
/* The conversation redrawn (the owner, 2026-11-29): no Customer tab — the pane is Copilot alone, and a wide screen opens
 * it on arrival unless it was closed in this tab. `shutBefore` stands for that closing, so a test starts from a closed pane. */
function fixture(phone = false, delayAsk = false, failPanel = false, shutBefore = true) {
  const handlers:Record<string,((e:any)=>void)[]> = {};
  const root = new Element({'data-conversation':'c1'});
  const ask = new Element({'data-open-tool':'ask'});
  const form = new Element({},'form'), id = new Element({name:'draftId'},'input'); id.value='actual-draft';
  const box = new Element({'data-keep':'c1:edit'},'textarea'); box.value='my exact words';box.setSelectionRange(3,7);box.form=form; form.add(id,box);
  const slot = new Element({'data-copilot-slot':''}), status = new Element({'data-tool-status':'','data-stale':'stale','data-used':'used','data-no-composer':'take over','data-failed':'failed','data-busy':'Working on your question…'});
  const close = new Element({'data-close-tool':''}), retry = new Element({'data-retry-tool':''});
  const recovery = new Element({'data-tool-recovery':''}).add(retry);recovery.hidden=true;
  const tools = new Element({'data-conversation-tools':'','data-copilot-url':'/app/inbox/c1/copilot'}).add(close,slot,status,recovery);
  const thread = new Element({class:'conv-thread'}), acts = new Element({class:'conv-acts'});
  thread.scrollTop=-80; acts.scrollTop=24; root.add(ask,form,tools,thread,acts);
  const doc = new Element().add(root) as Element & {addEventListener:Function;importNode:Function};
  doc.addEventListener=(kind:string,handler:(e:any)=>void)=>{(handlers[kind]??=[]).push(handler);};doc.importNode=(x:Element)=>x;
  const calls:{url:string;options:any}[]=[];
  let resolveReply:(x:any)=>void=()=>{};
  const panel = new Element({'data-copilot-panel':'','data-conversation-id':'c1'}).add(new Element({id:'copilot-title'}));
  const fetch = (url:string,options:any) => {
    calls.push({url,options});
    if (url.endsWith('/reply')) return new Promise(resolve => {resolveReply=(answer)=>resolve({json:()=>Promise.resolve(answer)});});
    if (delayAsk && options.method === 'POST') return new Promise(() => {});
    if (failPanel) { failPanel=false;return Promise.resolve({ok:false}); }
    return Promise.resolve({ok:true,text:()=>Promise.resolve('panel')});
  };
  const scrolls: number[][] = [], timers: (()=>void)[] = [];
  const window = {fetch,addEventListener:doc.addEventListener,scrollX:0,scrollY:420,matchMedia:(q:string)=>({matches:q.includes('min-width')?!phone:phone}),scrollTo(x:number,y:number){scrolls.push([x,y]);this.scrollY=y;}};
  runInNewContext(COPILOT_SCRIPT,{document:doc,window,fetch,location:{pathname:'/app/inbox/c1',search:'',hash:'',href:'https://nomi.test/app/inbox/c1'},history:{pushState(){},replaceState(){}},sessionStorage:{getItem:()=>shutBefore?'1':null,setItem(){},removeItem(){}},setTimeout:(fn:()=>void)=>{timers.push(fn);return timers.length;},clearTimeout:()=>{},URL,URLSearchParams,
    FormData:class { [Symbol.iterator]() {return [['revision','r1'],['q','draft a reply']][Symbol.iterator]();} },
    DOMParser:class {parseFromString(){return new Element().add(panel);}},Event:class {constructor(readonly type:string){}}});
  const fire=(kind:string,target:Element,extra:Record<string,unknown>={})=>{const e={target,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...extra};handlers[kind]?.forEach(h=>h(e));return e;};
  const use = new Element({'data-copilot-use':''},'form'); use.action='/app/inbox/c1/copilot/reply'; tools.add(use);
  return {window,scrolls,timers,thread,acts,retry,recovery,root,box,id,ask,close,status,calls,use,tools,fire,resolve:(x:any)=>resolveReply(x)};
}
describe('context panel keeps owner work',()=>{
  it('the conversation redrawn (2026-11-29): a wide screen opens Copilot beside the conversation, taking no focus', async () => {
    const f=fixture(false,false,false,false);await flush();
    expect(f.root.getAttribute('data-tool-open')).toBe('ask');
    expect(f.box.focused).toBe(false);expect(f.calls.map(c=>c.options.method)).toEqual(['GET']);
    const p=fixture(true,false,false,false);expect(p.root.hasAttribute('data-tool-open')).toBe(false);
    const shut=fixture();expect(shut.root.hasAttribute('data-tool-open')).toBe(false);expect(shut.calls).toHaveLength(0);
  });
  it('holds the existing desktop decision-region height while the pane narrows it', () => {
    const f=fixture();f.fire('click',f.ask);
    expect(f.root.styleValues['--conversation-acts-height']).toBe('358px');
    f.fire('click',f.close);expect(f.root.styleValues['--conversation-acts-height']).toBeUndefined();
    const phone=fixture(true);phone.fire('click',phone.ask);expect(phone.root.styleValues['--conversation-acts-height']).toBeUndefined();
  });
  it('offers explicit recovery after an opening failure and hides it after a successful retry', async () => {
    const f=fixture(false,false,true);f.fire('click',f.ask);await flush();
    expect(f.status.textContent).toBe('failed');expect(f.recovery.hidden).toBe(false);
    expect(f.calls).toHaveLength(1);f.fire('click',f.retry);await flush();
    expect(f.calls).toHaveLength(2);expect(f.calls[1]?.options.method).toBe('GET');
    expect(f.recovery.hidden).toBe(true);expect(f.status.textContent).toBe('');
    expect(f.box.value).toBe('my exact words');
  });
  it('opening uses only GET, the pane never replaces the composer, Escape returns focus and selection',async()=>{
    const f=fixture();f.fire('click',f.ask);await flush();
    expect(f.calls.map(c=>c.options.method)).toEqual(['GET']);
    f.fire('keydown',f.close,{key:'Escape'});
    expect(f.box.value).toBe('my exact words');expect([f.box.selectionStart,f.box.selectionEnd]).toEqual([3,7]);
    expect(f.ask.focused).toBe(true);expect(f.root.hasAttribute('data-tool-open')).toBe(false);
  });
  it('starts a phone pane at its heading and restores the exact conversation scroll on close', () => {
    const f=fixture(true);f.fire('click',f.ask);expect(f.scrolls.at(-1)).toEqual([0,0]);
    f.fire('click',f.close);expect(f.scrolls.at(-1)).toEqual([0,420]);
    expect(f.box.value).toBe('my exact words');expect([f.box.selectionStart,f.box.selectionEnd]).toEqual([3,7]);
  });
  it('native Back restores reading and focus after the browser restores the fragment', () => {
    // B2-V02: popstate precedes the browser's #latest scroll/focus reset. Restoring only inside popstate loses both.
    const f=fixture();f.fire('click',f.ask);
    f.fire('popstate',f.root,{state:null});
    f.thread.scrollTop=-140;f.acts.scrollTop=0;f.ask.focused=false;
    f.timers.splice(0).forEach(fn=>fn());
    expect(f.thread.scrollTop).toBe(-80);expect(f.acts.scrollTop).toBe(24);
    expect(f.ask.focused).toBe(true);expect(f.box.value).toBe('my exact words');
  });
  it('settles the restored conversation layout before restoring its reading position', () => {
    // B2-V02, round 3: Chromium can still have a fragment layout pending after popstate.
    // A scroll request against the old pane layout is discarded; reading the restored
    // box settles that layout before the saved reading position is applied.
    const f=fixture(true);f.fire('click',f.ask);
    let pendingLayout=true;
    f.root.getBoundingClientRect=()=>{pendingLayout=false;return {height:358,top:610.5};};
    const scrollTo=f.window.scrollTo.bind(f.window);
    f.window.scrollTo=(x,y)=>{if (!pendingLayout) scrollTo(x,y);};
    f.fire('popstate',f.root,{state:null});
    f.timers.splice(0).forEach(fn=>fn());
    expect(f.window.scrollY).toBe(420);
    expect(f.ask.focused).toBe(true);expect(f.box.value).toBe('my exact words');
  });
  it('keeps the latest caret when the owner edits while a desktop pane is open',()=>{
    const f=fixture();f.fire('click',f.ask);f.box.value+=' typed';f.box.setSelectionRange(19,19);
    f.fire('click',f.close);expect([f.box.selectionStart,f.box.selectionEnd]).toEqual([19,19]);
  });
  it('validates only once, appends to words typed during validation and never submits the reply',async()=>{
    const f=fixture();f.fire('submit',f.use);f.fire('submit',f.use);f.box.value+=' while waiting';
    f.resolve({ok:true,text:'Checked suggestion',revision:'r1',draftId:'actual-draft',assignedTo:null});await flush();
    expect(f.calls).toHaveLength(1);expect(f.calls[0]?.url).toBe('/app/inbox/c1/copilot/reply');
    expect(f.box.value).toBe('my exact words while waiting\n\nChecked suggestion');expect(f.id.value).toBe('actual-draft');expect(f.box.events).toEqual(['input']);
  });
  it('discards pending Use when a new ask starts, its form is removed, or the pane closes', async () => {
    for (const invalidate of ['new ask', 'removed form', 'close']) {
      const f=fixture();f.fire('click',f.ask);await flush();f.fire('submit',f.use);
      if (invalidate === 'new ask') {
        const nextAsk = new Element({'data-copilot-ask':''},'form');nextAsk.action='/app/inbox/c1/copilot';f.tools.add(nextAsk);
        f.fire('submit',nextAsk); // Invalidate immediately, before the replacement fragment arrives.
      } else if (invalidate === 'removed form') f.use.isConnected=false;
      else f.fire('click',f.close);
      f.resolve({ok:true,text:'Old 5% suggestion',draftId:'actual-draft',assignedTo:null});await flush();
      expect(f.box.value).toBe('my exact words');expect(f.box.events).toEqual([]);
      if (invalidate === 'new ask') expect(f.root.getAttribute('data-tool-open')).toBe('ask');
    }
  });
  it('clears dismissed validation status but preserves a newer question status', async () => {
    for (const next of ['close', 'new ask']) {
      const f=fixture(false,true);f.fire('click',f.ask);await flush();f.fire('submit',f.use);
      expect(f.status.textContent).toBe('Working on your question…');
      if (next === 'new ask') {
        const form=new Element({'data-copilot-ask':''},'form');form.action='/app/inbox/c1/copilot';f.tools.add(form);f.fire('submit',form);
      }
      f.fire('click',f.close);
      f.fire('click',f.ask);
      expect(f.status.textContent).toBe(next === 'new ask' ? 'Working on your question…' : '');
      f.resolve({ok:true,text:'Dismissed suggestion',draftId:'actual-draft',assignedTo:null});await flush();
      expect(f.box.value).toBe('my exact words');
      expect(f.status.textContent).toBe(next === 'new ask' ? 'Working on your question…' : '');
    }
  });
  it('does not apply a fresh panel answer to an older visible approval', async () => {
    const f=fixture();f.fire('submit',f.use);
    f.resolve({ok:true,text:'For the replacement draft',revision:'fresh',draftId:'replacement-draft',assignedTo:null});await flush();
    expect(f.box.value).toBe('my exact words');expect(f.status.textContent).toBe('stale');
  });
  it('a manual reply keeps its existing ownership context and never takes over', async () => {
    for (const holder of ['owner','another-person']) {
      const f=fixture();f.box.attrs['data-keep']='c1:reply';f.box.attrs['data-copilot-holder']='owner';f.id.attrs['name']='not-draft';
      f.fire('submit',f.use);f.resolve({ok:true,text:'Manual suggestion',draftId:null,assignedTo:holder});await flush();
      expect(f.box.value).toBe(holder==='owner' ? 'my exact words\n\nManual suggestion' : 'my exact words');
      expect(f.calls.every(c=>c.url.endsWith('/copilot/reply'))).toBe(true);
    }
  });
  it('stale advice or a changed actual draft leaves typed words untouched',async()=>{
    for(const serverStale of [true,false]) {
      const f=fixture();f.fire('submit',f.use);if(!serverStale)f.id.value='replacement-draft';
      f.resolve(serverStale?{ok:false,reason:'stale'}:{ok:true,text:'Do not insert'});await flush();
      expect(f.box.value).toBe('my exact words');expect(f.box.events).toEqual([]);expect(f.status.textContent).toBe('stale');
    }
  });
});
