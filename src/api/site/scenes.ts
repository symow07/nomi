import { esc } from '../web/layout.js';
import { solarSvg } from '../web/icons.js';
import { BRAND_LOGO } from '../web/brandLogos.js';
import { markSmall } from '../../core/owner/brand.js';
import { SITE_SALE } from './facts.js';

/**
 * THE SITE'S SCENES (rule 183; the owner, 2026-12-14: "there are a bunch of screenshots, and most of them aren't useful
 * … this is the kind of presentation that I want for Nomi, not thousands of screenshots"). In place of full pictures of
 * the app, a few calm scenes drawn in the app's own look, each telling one thing: only the parts of the app that idea
 * needs, at the app's own sizes, on the seal's magentas. No device around them, no cursor, no invented figure: the
 * people, products and prices are the demo shop's (Halden Studio, `facts.ts`).
 *
 * A scene that plays sits inside a `data-loop` (the site's one script, `siteScript.ts`): its parts carry the same
 * marks as the rest of the site (`data-grow`, `data-out`, `data-on`). Without the script, or under reduced motion, a
 * scene shows its last moment, whole: the parts marked `pre` are the moments before it, shown only while it plays.
 * The whole scene is one picture to a screen reader, described by its `aria-label`.
 */

const S = SITE_SALE;
const $ = (n: number): string => `$${n}`;

/** A channel's own logo, small, in its own colours (the app's drawings, `brandLogos.ts`). */
const logo = (name: 'instagram' | 'whatsapp' | 'messenger', key: string): string => {
  const d = BRAND_LOGO[name];
  const paint = name === 'instagram'
    ? `<defs><linearGradient id="sc-ig-${key}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FFD600"/><stop offset=".25" stop-color="#FF7A00"/><stop offset=".5" stop-color="#FF0069"/><stop offset=".75" stop-color="#D300C5"/><stop offset="1" stop-color="#7638FA"/></linearGradient></defs><path fill="url(#sc-ig-${key})" d="${d}"/>`
    : `<path fill="${name === 'whatsapp' ? '#25D366' : '#00B2FF'}" d="${d}"/>`;
  return `<svg class="lg" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">${paint}</svg>`;
};
const face = (letter: string, tone = ''): string => `<span class="sf${tone}">${esc(letter)}</span>`;

/** The app's rail, as Nomi draws it: the seal, then the areas, one of them where you are. */
const rail = (here: 'inbox' | 'books'): string => {
  const at = (name: Parameters<typeof solarSvg>[1], on: boolean): string => `<i${on ? ' class="on"' : ''}>${solarSvg('ri', name, 18)}</i>`;
  return `<span class="rl"><span class="rm">${markSmall(26, null)}</span>${at('home-2', false)}${at('inbox', here === 'inbox')}${at('users-group-rounded', false)}${at('box', false)}${at('notebook-minimalistic', here === 'books')}${at('chart-2', false)}</span>`;
};

/**
 * ONE SALE, BOTH SIDES (Home, "The rest of that sale"). Nomi's Inbox on the left, the customer's own chat on the right,
 * the same words on each. On the sixteen-second clock of the steps under it: the reply waits for your Send, goes out as
 * written and reaches Emma; her yes comes back on both sides; it becomes an order that waits for your tap; confirming
 * it drafts the invoice in Books.
 */
export function sceneSale(mark: string): string {
  const reply = `I can’t go as low as ${$(S.asked)}, but for two I can do ${$(S.offered)} each, so ${$(S.total)} for both. Does that work for you?`;
  const first = 'Hi! Is the linen shirt still in sand, size M?';
  const stock = `Hi Emma, yes, sand in M is in stock. It’s ${$(S.list)}.`;
  const ask = `I’d like two. Could you do ${$(S.asked)} each?`;
  const yes = 'Perfect, two please!';
  const row = (l: string, name: string, ch: 'instagram' | 'whatsapp' | 'messenger', line: string, when: string, cls = ''): string =>
    `<li${cls ? ` class="${cls}"` : ''}>${face(l, cls ? '' : ' t2')}<span class="rn"><b>${logo(ch, `r${l}`)}${esc(name)}</b><span>${esc(line)}</span></span><small>${esc(when)}</small></li>`;
  const seal = `<span class="sl2" aria-hidden="true">${mark}</span>`;
  const label = `Emma writes to Halden Studio on Instagram: is the linen shirt still in sand, size M, and could she have two at ${$(S.asked)} each. `
    + `In Nomi, the reply is written from the shop’s prices, ${$(S.offered)} each, ${$(S.total)} for both, and waits for Send. Sent, it reaches Emma’s chat as written. `
    + `She says yes; the order waits for the owner’s tap, and confirming it drafts her invoice in Books.`;

  const desk = `<div class="win desk">${rail('inbox')}
<div class="ls"><p class="lh">Inbox</p><ul>${row('E', 'Emma Clarke', 'instagram', ask, '11:31', 'on')}${row('L', 'Layla Haddad', 'whatsapp', 'Hello, which colours does…', '10:48')}${row('P', 'Priya Shah', 'whatsapp', 'Does the wrap dress come…', '10:12')}${row('J', 'James Lee', 'messenger', 'Nomi: The inside leg is…', '09:40')}</ul></div>
<div class="cv"><div class="chd">${face('E')}<b>Emma Clarke</b><span class="chp">${logo('instagram', 'h')}Instagram</span></div>
<div class="ms">
<p class="b cb">${esc(first)}<small>10:55</small></p>
<p class="b nb">${esc(stock)}<small>10:56 · Sent</small>${seal}</p>
<p class="b cb">${esc(ask)}<small>11:31</small></p>
<div class="pre" data-out="6.9" data-shut><div class="dr"><p class="dk"><span>Nomi drafted</span> · Instagram</p><p class="dt">${esc(reply)}</p><p class="da"><span class="g">Hand to me</span><span class="sd">Send</span></p></div></div>
<div data-grow="7"><p class="b nb">${esc(reply)}<small>11:33 · Sent on your word</small>${seal}</p></div>
<div data-grow="8.6"><p class="b cb">${esc(yes)}<small>11:35</small></p></div>
<div data-grow="10.2"><p class="od"><span class="ot"><b>Order</b><span>2 × Linen shirt, sand, M · ${$(S.total)}</span></span><span class="os"><span class="w pre" data-on="10.2 13.4">Waits for your tap</span><span class="k" data-on="13.4 16">Confirmed</span></span></p></div>
<div data-grow="13.4"><p class="iv">${solarSvg('ri', 'notebook-minimalistic', 16)}<span>Invoice drafted in Books, made out to Emma Clarke</span></p></div>
</div></div></div>`;

  const cust = `<div class="win cust"><div class="kh">${face('H', ' ink')}<span class="kn"><b>Halden Studio</b><span>${logo('instagram', 'k')}Instagram</span></span></div>
<div class="ms">
<p class="b me">${esc(first)}</p>
<p class="b them">${esc(stock)}</p>
<p class="b me">${esc(ask)}</p>
<div data-grow="7.4"><p class="b them">${esc(reply)}</p></div>
<div data-grow="8.6"><p class="b me">${esc(yes)}</p></div>
</div><p class="kb">Message…</p></div>`;

  return `<figure class="sc sc-sale" role="img" aria-label="${esc(label)}"><div class="stage">
<p class="cap a">In Nomi</p><p class="cap b">What Emma sees</p>
${desk}
${cust}
</div></figure>`;
}

/**
 * The scenes' rules. The app's own sizes (14 and 15 pixel text, 12 pixel corners) on the site's paper, and the stage
 * in the seal's magentas. No "%": the stage's room is lengths and fractions.
 */
export const SCENES_CSS = `
.sc{margin:0 auto;max-width:1200px}
.sc .stage{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 340px;grid-template-rows:auto 560px;column-gap:28px;row-gap:12px;padding:40px 48px 56px;border-radius:28px;color:var(--ink);
 background:radial-gradient(900px 520px at 1100px 620px,rgba(179,27,110,.55),transparent),radial-gradient(800px 600px at 0 0,#FBEAF2,transparent),linear-gradient(160deg,#F7E4EE,#EBC3D8 55em);
 box-shadow:inset 0 0 0 1px rgba(154,15,94,.08)}
.sc .cap{font-size:14px;font-weight:500;color:var(--m3);display:flex;align-items:center;gap:8px}.sc .cap:before{content:"";width:6px;height:6px;background:var(--m);flex:none}
.sc .win{background:#fff;border-radius:16px;box-shadow:0 0 0 1px rgba(60,10,40,.07),0 30px 60px -30px rgba(90,10,55,.45);overflow:hidden;min-height:0;font-size:14px;line-height:1.4}
.sc .desk{display:grid;grid-template-columns:52px 216px minmax(0,1fr)}
.sc .rl{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 0;background:#FBF6F8;border-right:1px solid rgba(29,18,24,.06)}
.sc .rm{margin-bottom:10px;display:flex}.sc .rm svg{width:26px;height:26px}
.sc .rl i{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;color:#5A4B52}.sc .rl i.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(29,18,24,.12)}
.sc .ls{border-right:1px solid rgba(29,18,24,.07);padding:16px 10px;min-width:0}
.sc .lh{font-weight:600;font-size:17px;padding:2px 8px 12px}
.sc .ls li{display:grid;grid-template-columns:30px minmax(0,1fr) auto;column-gap:9px;align-items:start;padding:9px 8px;border-radius:10px}
.sc .ls li.on{background:#fff;box-shadow:0 0 0 1px rgba(29,18,24,.08),0 2px 6px -2px rgba(29,18,24,.12)}
.sc .rn{display:grid;min-width:0}.sc .rn b{display:flex;align-items:center;gap:5px;font-weight:600;font-size:14px;white-space:nowrap}
.sc .rn span{color:var(--ink3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}
.sc .ls small{font-size:12px;color:var(--ink3);padding-top:2px}
.sc .sf{display:grid;place-items:center;width:30px;height:30px;border-radius:50px;background:#E2EEF0;color:#2F6670;font-weight:600;font-size:13px;flex:none}
.sc .sf.t2{background:#F3ECE4;color:#7A5A36}.sc .sf.ink{background:var(--ink);color:#fff}
.sc .lg{flex:none}
.sc .cv{display:flex;flex-direction:column;min-width:0;min-height:0}
.sc .chd{display:flex;align-items:center;gap:10px;padding:14px 20px;border-bottom:1px solid rgba(29,18,24,.07)}.sc .chd b{font-size:17px;font-weight:600}
.sc .chp{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--ink2);background:#F5F1F3;border-radius:50px;padding:3px 9px}
.sc .ms{flex:1;display:flex;flex-direction:column;justify-content:flex-end;-webkit-mask-image:linear-gradient(transparent,#000 36px);mask-image:linear-gradient(transparent,#000 36px);padding:16px 20px 18px;overflow:hidden;min-height:0}
.sc .ms>div{display:flex;flex-direction:column}.sc .ms>p+p,.sc .ms>[data-grow]>*,.sc .ms>.pre{margin-top:10px}
.sc .b{position:relative;max-width:78ch;width:fit-content;padding:9px 13px;border-radius:14px;font-size:14px}
.sc .b small{display:block;font-size:11px;color:var(--ink3);margin-top:3px;text-align:right}
.sc .desk .b{max-width:340px}
.sc .desk .cb{background:#F3F1F2}
.sc .desk .nb{align-self:flex-end;background:#F9E3EE;margin-right:30px}
.sc .sl2{position:absolute;right:-30px;bottom:2px;display:flex}.sc .sl2 svg{width:22px;height:22px}
.sc .dr{border:1px solid rgba(29,18,24,.1);border-radius:14px;padding:12px 14px;box-shadow:0 10px 24px -16px rgba(90,10,55,.4);background:#fff}
.sc .dk{font-size:12px;color:var(--ink3)}.sc .dk span{display:inline-block;background:#F9E3EE;color:var(--m3);font-weight:600;border-radius:50px;padding:2px 9px}
.sc .dt{margin:8px 0 10px;background:#F6F4F5;border-radius:10px;padding:8px 10px}
.sc .da{display:flex;justify-content:flex-end;gap:8px}.sc .da span{border-radius:50px;padding:6px 16px;font-weight:500;font-size:13px}
.sc .da .g{box-shadow:inset 0 0 0 1px rgba(29,18,24,.25)}.sc .da .sd{background:var(--ink);color:#fff}
.sc .od{align-self:center;display:flex;align-items:center;gap:14px;border:1px solid rgba(29,18,24,.1);border-radius:12px;padding:8px 8px 8px 14px;font-size:13px;background:#fff}
.sc .ot{display:grid}.sc .ot span{color:var(--ink2)}
.sc .os{display:grid}.sc .os>span{grid-area:1/1;border-radius:50px;padding:5px 12px;font-weight:500;font-size:12px;text-align:center}
.sc .os .w{background:#FFF1DC;color:#7A4A06}.sc .os .k{background:#E3F3E8;color:#1F6B39}
.sc .iv{align-self:center;display:flex;align-items:center;gap:8px;font-size:13px;color:var(--m3);background:#FBEFF5;border-radius:50px;padding:6px 14px}
.sc .cust{display:flex;flex-direction:column;border-radius:22px}
.sc .kh{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid rgba(29,18,24,.07)}
.sc .kn{display:grid}.sc .kn b{font-size:15px;font-weight:600}.sc .kn span{display:flex;align-items:center;gap:5px;font-size:12px;color:var(--ink3)}
.sc .cust .ms{padding:14px}
.sc .cust .b{max-width:250px;border-radius:18px}
.sc .me{align-self:flex-end;color:#fff;background:linear-gradient(150deg,var(--m2),var(--m3))}
.sc .them{background:#F1EEF0}
.sc .kb{margin:0 14px 14px;border-radius:50px;padding:10px 16px;font-size:14px;color:var(--ink3);box-shadow:inset 0 0 0 1px rgba(29,18,24,.12)}
[data-loop]:not(.playing) .sc .pre{display:none}
@media (max-width:1060px){.sc .desk{grid-template-columns:52px minmax(0,1fr)}.sc .ls{display:none}}
@media (max-width:700px){
 .sc .stage{grid-template-columns:minmax(0,1fr);grid-template-rows:auto 420px auto 330px;padding:22px 14px 26px;border-radius:20px}
 .sc .cap.b{grid-row:3;margin-top:10px}.sc .cust{grid-row:4}
 .sc .desk{grid-template-columns:minmax(0,1fr)}.sc .rl{display:none}
 .sc .desk .b{max-width:240px}.sc .chd{padding:12px 14px}.sc .ms{padding:12px 14px}
 .sc .cust .ms{padding:12px}.sc .cust .b{max-width:220px}
 .sc .od{flex-direction:column;align-items:stretch;gap:6px}
}
`;
