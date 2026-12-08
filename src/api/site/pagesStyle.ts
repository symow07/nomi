/**
 * The multi-page site's own rules (2026-12-04), after `SITE_CSS`: the bar's Product menu, the screens of Nomi, the
 * tabs, and the parts of the feature pages. The same theme, fonts and five text sizes (14, 16, 18, 22, 28, plus the
 * display sizes); no "%" anywhere: lengths, fractions and container units only.
 */
export const PAGES_CSS = `
/* the bar: the Product menu */
.nav .r{gap:26px}
.nl{display:inline-flex;align-items:center;min-height:44px;opacity:.92;cursor:pointer}.nl:hover,.nl[aria-current],.nl.on{opacity:1}
.nl[aria-current]{text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:8px}
details.pm{position:relative}
details.pm summary{list-style:none;display:inline-flex;gap:8px}details.pm summary::-webkit-details-marker{display:none}
details.pm summary:after{content:"";width:7px;height:7px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-2px) rotate(45deg);transition:transform .2s}
details.pm[open] summary:after{transform:translateY(2px) rotate(-135deg)}
.panel{position:absolute;top:calc(1lh + 30px);left:-24px;z-index:5;display:grid;width:620px;grid-template-columns:minmax(0,1fr) 220px;gap:12px;padding:14px;background:#fff;color:var(--ink);border-radius:8px;box-shadow:0 0 0 1px rgba(60,10,40,.08),0 30px 70px -20px rgba(50,0,28,.45)}
details.pm[open] .panel{animation:drop .18s ease-out}
@keyframes drop{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
.mh{font:500 14px/1 HK,sans-serif;color:var(--ink3);padding:8px 12px 10px}
.pl a,.mp a:not(.btn):not(.lnk){display:grid;gap:2px;padding:10px 12px;border-radius:6px;min-height:44px}
.pl a:hover,.pl a[aria-current],.mp a[aria-current]{background:var(--blush)}
.pl b,.mp b{font:500 16px/1.25 HK,sans-serif}.pl span,.mp a span{font-size:14px;line-height:1.35;color:var(--ink3)}
.ptile{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;padding:16px;border-radius:6px;background:var(--m);color:#fff;min-height:200px;position:relative;overflow:hidden}
.ptile .pmk{position:absolute;right:-18px;top:-14px;width:120px;opacity:.9;--color-brand:#fff;--color-coin:#fff;transform:rotate(-8deg)}.ptile .pmk svg{width:120px;height:120px;display:block}
.ptile b{font:400 22px/1.15 NR,Georgia,serif;letter-spacing:-.015em}.ptile span{font-size:14px;line-height:1.35;opacity:.92}
details.mm{display:none}
/* the phone menu */
details.mm summary{list-style:none;display:grid;place-items:center;align-content:center;gap:6px;width:44px;height:44px;cursor:pointer}details.mm summary::-webkit-details-marker{display:none}
details.mm summary i{display:block;width:20px;height:1.5px;background:currentColor;transition:transform .2s}
details.mm[open] summary i:first-child{transform:translateY(3.75px) rotate(45deg)}details.mm[open] summary i:last-child{transform:translateY(-3.75px) rotate(-45deg)}
.mp{position:fixed;left:0;right:0;top:54px;bottom:0;overflow:auto;background:#fff;color:var(--ink);padding:8px 12px 32px;z-index:6}
.ma{display:flex;gap:20px;align-items:center;padding:20px 12px 0}
/* reveal and wires, once the script is on */
.js .rv{transition:opacity .6s cubic-bezier(.2,.6,.2,1),transform .6s cubic-bezier(.2,.6,.2,1)}
.js .rv:not(.seen){opacity:0;transform:translateY(18px)}
.js .sw .wire path{stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.3s cubic-bezier(.4,0,.2,1)}
.js .sw.seen .wire path{stroke-dashoffset:0}
.js .sw .wr path{transition-delay:.5s}
.js .steps li{transition:opacity .5s,transform .5s}.js .steps:not(.seen) li{opacity:.2;transform:translateY(8px)}
.js .steps li:nth-child(2){transition-delay:.25s}.js .steps li:nth-child(3){transition-delay:.5s}
/* a page's opening */
.ph{padding-top:80px}
.ph .pg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,640px);column-gap:clamp(36px,5vw,80px);align-items:center;padding-top:clamp(32px,6vh,64px);padding-bottom:clamp(56px,8vh,96px)}
.ph .pg.solo{grid-template-columns:minmax(0,820px)}
.ph h1{font:var(--dw) clamp(44px,4.6vw,72px)/1.02 var(--disp);letter-spacing:var(--dl);text-wrap:balance}
.ph .lead{color:#fff;opacity:.94;max-width:28em}
/* the screen of Nomi */
.app{margin:0;container-type:inline-size;color:var(--ink);font:400 14px/1.4 HK,system-ui,sans-serif}
.a-in{display:grid;grid-template-columns:150px minmax(0,1fr);min-height:420px;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 0 0 1px rgba(60,10,40,.1),0 44px 90px -40px rgba(50,0,28,.7)}
.a-rail{background:#F7F5F6;border-right:1px solid var(--line);padding:14px 10px;display:flex;flex-direction:column;gap:12px}
.a-biz{display:flex;align-items:center;gap:8px}.a-biz b{font-weight:500;line-height:1.2}.a-mk{width:26px;flex:none}.a-mk svg{width:26px;height:26px;display:block}
.a-rail ul{display:grid;gap:2px}.a-rail li,.a-set{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:6px;color:var(--ink2)}
.a-rail li i,.a-set i{width:12px;height:12px;border:1.5px solid currentColor;border-radius:3px;opacity:.7}
.a-rail li.on{background:#fff;color:var(--ink);font-weight:500;box-shadow:0 0 0 1px var(--line)}
.a-rail li em{margin-left:auto;font-style:normal;font-size:14px;color:var(--m);font-weight:500}
.a-set{margin-top:auto}
.a-page{min-width:0;display:flex}
.a-list{width:250px;flex:none;border-right:1px solid var(--line);padding:14px 0}
.a-list.a-wide{width:auto;flex:1;padding:14px 16px}
.a-h{font:500 16px/1.2 HK,sans-serif;padding:0 14px 10px}.a-wide .a-h{padding:0}
.a-views{display:flex;flex-wrap:wrap;gap:4px;padding:0 10px 10px}.a-views li{padding:4px 8px;border-radius:6px;color:var(--ink2);white-space:nowrap}.a-views li.on{background:var(--blush);color:var(--ink);font-weight:500}.a-views em{font-style:normal;color:var(--m);margin-left:2px}
.a-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}.a-new2{border:1px solid var(--line);border-radius:6px;padding:5px 10px}
.a-cols{display:grid;grid-template-columns:150px minmax(0,1fr);gap:14px}
.a-side{display:grid;align-content:start;padding:0}.a-side li{display:flex;justify-content:space-between}
.a-rows{border-top:1px solid var(--line)}
.a-row{display:grid;grid-template-columns:28px minmax(0,1fr) auto;grid-template-areas:"f w s" "f w c";column-gap:10px;align-items:center;padding:9px 14px;border-bottom:1px solid var(--line);overflow:hidden}
.a-wide .a-row{padding:9px 4px}
.a-face{grid-area:f;display:grid;place-items:center;width:28px;height:28px;border-radius:99px;background:var(--blush2);color:var(--m3);font-weight:500}
.a-who{grid-area:w;min-width:0}.a-who b{display:block;font-weight:500}.a-who span{display:block;color:var(--ink3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.a-st{grid-area:s;justify-self:end;font-size:14px;color:var(--ink3);white-space:nowrap}.a-ch{grid-area:c;justify-self:end;font-size:14px;color:var(--ink3)}
.a-need{font-style:normal;color:var(--m);font-weight:500;display:inline-flex;align-items:center;gap:6px}.a-need:before{content:"";width:6px;height:6px;border-radius:9px;background:var(--m)}
.a-new{background:#FFF8FB}
.a-snz{color:var(--ink2)}
.a-note{margin-top:12px;padding:10px 12px;background:#FFF6D9;border-radius:6px;color:var(--ink2)}.a-note b{color:var(--ink);font-weight:500;margin-right:6px}
.a-conv{flex:1;min-width:0;display:flex;flex-direction:column}
.a-ch2{display:flex;align-items:baseline;gap:8px;padding:14px 18px;border-bottom:1px solid var(--line)}.a-ch2 b{font:500 16px/1.2 HK,sans-serif}.a-ch2 span{color:var(--ink3)}.a-back{margin-right:6px}
.a-thread{display:flex;flex-direction:column;gap:10px;padding:16px 18px;min-width:0;flex:1}
.a-msg{align-self:flex-start;max-width:30em;background:var(--blush);border-radius:16px 16px 16px 4px;padding:8px 13px}
.a-dots{display:flex;gap:4px;padding:6px 2px;height:6px;margin-bottom:-28px;opacity:0}.a-dots i{width:6px;height:6px;border-radius:9px;background:var(--ink3);opacity:.6}
.a-card{align-self:stretch;border:1px solid rgba(154,15,94,.28);border-radius:10px;padding:12px 14px;background:#fff}
.a-by{display:flex;align-items:center;gap:8px;margin-bottom:6px}.a-by b{font-weight:500;white-space:nowrap}.a-sm{width:18px}.a-sm svg{width:18px;height:18px;display:block}
.a-swap{display:inline-grid;margin-left:auto;font-size:14px;color:var(--ink3)}.a-swap>*{grid-area:1/1;justify-self:end;white-space:nowrap}
.a-ok{color:var(--m);font-weight:500;white-space:nowrap}.a-by .a-ok,.a-by .a-swap{margin-left:auto}
.a-text{font:400 16px/1.35 NR,Georgia,serif;font-size:18px;color:var(--ink)}
.a-check{margin-top:8px;font-size:14px;color:var(--ink2);display:flex;align-items:center;gap:6px}.a-check:before{content:"";width:9px;height:5px;border-left:1.5px solid var(--m);border-bottom:1.5px solid var(--m);transform:translateY(-2px) rotate(-45deg)}
.a-acts{display:flex;gap:8px;margin-top:10px}
.a-btn{position:relative;display:inline-flex;align-items:center;padding:6px 14px;border-radius:6px;background:var(--ink);color:#fff;font-weight:500}
.a-btn2{display:inline-flex;align-items:center;padding:6px 12px;border-radius:6px;border:1px solid var(--line);color:var(--ink2)}
.a-ring{position:absolute;inset:-6px;border:2px solid var(--m);border-radius:10px;opacity:0;pointer-events:none}
.a-line{display:flex;justify-content:space-between;gap:12px;padding:5px 0;border-bottom:1px solid var(--line)}.a-tot{border:0}.a-tot b{font:400 18px/1.2 NR,Georgia,serif}
[data-loop]:not(.playing) [data-shut]{display:none}
[data-out]{opacity:0}[data-on]:not(.z){opacity:0}
[data-loop].playing [data-out]{opacity:1}
.a-split{display:grid;grid-template-columns:minmax(0,1fr) 196px;flex:1;min-height:0}
.a-from{border-left:1px solid var(--line);padding:16px 14px;background:#FCFAFB;display:flex;flex-direction:column;gap:10px}
.a-fh{font-weight:500}.a-src b{display:block;font-weight:500}.a-src span{display:block;color:var(--ink3)}
.a-inv{position:relative;background:#fff;border-radius:6px;padding:10px 12px;box-shadow:0 0 0 1px var(--line)}
.a-ih{display:flex;justify-content:space-between;margin-bottom:4px}.a-ih b{font:400 18px/1.2 NR,Georgia,serif}
.a-paid{position:absolute;left:12px;bottom:12px;border:2px solid var(--m);color:var(--m);border-radius:3px;padding:2px 8px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;transform:rotate(-10deg)}
.a-set2,.a-books,.a-cop{flex:1;padding:16px 18px;min-width:0}
.a-opts{display:grid;gap:2px;margin-bottom:12px}
.a-opts li{position:relative;display:grid;grid-template-columns:22px minmax(0,1fr);column-gap:8px;padding:9px 0;border-top:1px solid var(--line)}.a-opts b{font-weight:500}.a-opts span{grid-column:2;color:var(--ink3)}
.a-rb,.a-rbx{grid-area:1/1;width:16px;height:16px;border-radius:99px;border:1.5px solid var(--m);margin-top:2px}.a-rbx{background:var(--m);box-shadow:inset 0 0 0 3.5px #fff}
.a-h2{font-weight:500;color:var(--ink3);margin:6px 0}
.a-kinds li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0;border-top:1px solid var(--line)}
.a-kinds q{font:400 16px/1.3 NR,Georgia,serif;quotes:"\\201C" "\\201D"}
.a-kinds .a-swap{margin:0}.a-w{border:1.5px dashed rgba(154,15,94,.55);color:var(--m);padding:2px 8px;border-radius:3px}.a-g{background:var(--m);color:#fff;padding:3.5px 9px;border-radius:3px}
.a-x{background:var(--ink);color:#fff;padding:3.5px 9px;border-radius:3px;font-size:14px;white-space:nowrap}
.a-kpi{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:14px}.a-kpi p{padding:10px 12px;border-radius:8px;box-shadow:0 0 0 1px var(--line)}.a-kpi span{display:block;color:var(--ink3)}.a-kpi b{font:400 22px/1.2 NR,Georgia,serif}.a-kpi .a-swap{display:grid;margin:0}.a-kpi .a-swap>*{justify-self:start}
.a-ir{display:grid;grid-template-columns:96px minmax(0,1fr) 80px 60px;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);overflow:hidden}.a-ir span:nth-child(3){text-align:right}.a-ihd{color:var(--ink3)}
.a-ir .a-swap{margin:0}.a-ir .a-swap>*{justify-self:start}
.a-match{margin-top:12px;padding:10px 12px;background:var(--blush);border-radius:6px}.a-match b{font-weight:500;margin-right:6px}
.a-ch3{display:flex;align-items:center;gap:8px;margin-bottom:14px}.a-ch3 b{font:500 16px/1 HK,sans-serif}
.a-qa{display:flex;flex-direction:column;gap:10px;min-height:290px}
.a-you{align-self:flex-end;background:var(--ink);color:#fff;border-radius:16px 16px 4px 16px;padding:8px 13px}
.a-ans{max-width:34em}.a-ans ul{margin-top:4px;display:grid;gap:4px}.a-ans li{padding-left:14px;position:relative}.a-ans li:before{content:"";position:absolute;left:0;top:9px;width:5px;height:5px;background:var(--m)}.a-ans b{font-weight:500}
.a-ask{display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding:8px 8px 8px 14px;border-radius:10px;box-shadow:0 0 0 1px var(--line);color:var(--ink3)}.a-ask i{font-style:normal;background:var(--m);color:#fff;border-radius:6px;padding:4px 12px}
.pv .paid{padding-bottom:64px}.pv .paid .stamp{top:auto;bottom:14px;left:18px;right:auto;width:78px;height:38px;font-size:16px}
/* tabs under one frame */
.tabsec{padding:clamp(64px,7vw,104px) 0}
.tabs{position:relative}
.tabs input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}
.tl3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.tl3 label{display:block;cursor:pointer;padding:0 0 14px;color:var(--ink3)}.tl3 b{font:500 18px/1.3 HK,sans-serif}
.tl3 i{display:block;height:2px;margin-top:14px;background:var(--line);position:relative;overflow:hidden}
.tl3 i:after{content:"";position:absolute;inset:0;background:var(--m);transform:scaleX(0);transform-origin:left}
.tp{margin-top:26px;padding:clamp(24px,3vw,40px);background:var(--blush);border-radius:10px}
.pn{display:none;grid-template-columns:minmax(0,1fr) minmax(0,460px);column-gap:clamp(28px,4vw,64px);align-items:center;min-height:300px}
.pt2 h2{font:var(--dw) clamp(28px,2.6vw,40px)/1.08 var(--disp);letter-spacing:var(--dl)}.pt2 p{font-size:18px;color:var(--ink2);margin-top:14px;max-width:28em}
.tabs input:nth-of-type(1):checked~.tp>:nth-child(1),.tabs input:nth-of-type(2):checked~.tp>:nth-child(2),.tabs input:nth-of-type(3):checked~.tp>:nth-child(3){display:grid;animation:fadein .35s ease-out}
@keyframes fadein{from{opacity:0}to{opacity:1}}
.tabs input:nth-of-type(1):checked~.tl3>:nth-child(1),.tabs input:nth-of-type(2):checked~.tl3>:nth-child(2),.tabs input:nth-of-type(3):checked~.tl3>:nth-child(3){color:var(--ink)}
.tabs input:nth-of-type(1):checked~.tl3>:nth-child(1) i:after,.tabs input:nth-of-type(2):checked~.tl3>:nth-child(2) i:after,.tabs input:nth-of-type(3):checked~.tl3>:nth-child(3) i:after{transform:scaleX(1)}
.tabs.run input:nth-of-type(1):checked~.tl3>:nth-child(1) i:after,.tabs.run input:nth-of-type(2):checked~.tl3>:nth-child(2) i:after,.tabs.run input:nth-of-type(3):checked~.tl3>:nth-child(3) i:after{animation:fill 8s linear}
@keyframes fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.tabs input:focus-visible~.tl3{outline:2px solid var(--m);outline-offset:6px;border-radius:3px}
.pv .paper{max-width:420px;margin-left:auto;font-size:16px}
.vw li{display:flex;justify-content:space-between;padding:10px 4px;border-top:1px solid var(--line)}.vw li:first-child{border:0}.vw li.on{color:var(--m);font-weight:500}
.nh{font-size:14px;color:var(--ink3);margin-bottom:8px}.nh b{color:var(--ink);font-weight:500}
.nt{font:400 22px/1.25 NR,Georgia,serif;letter-spacing:-.012em}
.sn{display:inline-flex;margin-top:12px;padding:3px 10px;border-radius:99px;background:var(--blush2);font-size:14px}
.pp{display:flex;align-items:center;gap:10px;font-size:18px;margin-bottom:8px}.pp b{font-weight:500}.pp .a-face{width:34px;height:34px}
.pch li{display:flex;justify-content:space-between;padding:9px 0;border-top:1px solid var(--line)}.pch .sg{color:var(--m)}
.pr{counter-reset:s}.pr li{counter-increment:s;display:grid;grid-template-columns:26px minmax(0,1fr);padding:9px 0;border-top:1px solid var(--line)}.pr li:before{content:counter(s);color:var(--m);font-weight:500}
.rp li{padding:10px 0 10px 26px;border-top:1px solid var(--line);position:relative}.rp li:before{content:"";position:absolute;left:0;top:14px;width:12px;height:12px;border-radius:99px;border:1.5px solid var(--m)}.rp li.dn:before{background:var(--m)}.rp b{display:block;font-weight:500}.rp span{font-size:14px;color:var(--ink3)}
.chip2{display:inline-flex;margin-top:12px;padding:3px 10px;border-radius:3px;border:1.5px dashed rgba(154,15,94,.55);color:var(--m);font-size:14px;font-weight:500}
.sb{display:flex;align-items:center;gap:8px;margin-bottom:8px}.sb .dot{width:10px;height:10px;border-radius:99px;background:var(--m)}.sb b{font-weight:500}
.stop .nt{font-size:18px}
.you{display:inline-block;margin-bottom:10px;background:var(--ink);color:#fff;border-radius:14px 14px 4px 14px;padding:7px 12px}
/* how it works, what it never does, next */
.how{padding:clamp(56px,6vw,88px) 0;background:var(--blush)}
.steps{counter-reset:st;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(24px,3vw,48px);margin-top:clamp(24px,3vw,40px)}
.steps li{counter-increment:st;border-top:1px solid var(--ink);padding-top:16px}.steps li:before{content:counter(st);display:block;font:400 28px/1 NR,Georgia,serif;color:var(--m);margin-bottom:12px}
.steps b{display:block;font:500 18px/1.3 HK,sans-serif}.steps p{font-size:16px;color:var(--ink2);margin-top:6px}
.never{padding:clamp(56px,6vw,88px) 0}
.nv{max-width:760px;padding:clamp(24px,3vw,40px);border:1.5px dashed rgba(154,15,94,.45);border-radius:6px;transform:rotate(-.4deg)}
.nv .for{color:var(--m);margin-bottom:12px}.nv h2{font:var(--dw) clamp(28px,2.8vw,40px)/1.08 var(--disp);letter-spacing:var(--dl)}.nv p:last-child{font-size:18px;color:var(--ink2);margin-top:12px}
.next{padding:0 0 clamp(48px,5vw,72px)}
.nx{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:24px;align-items:baseline;padding:24px 0;border-top:1px solid var(--ink);border-bottom:1px solid var(--line)}
.nx span{font-size:14px;color:var(--ink3);grid-row:1/3}.nx b{font:var(--dw) clamp(30px,3vw,44px)/1.1 var(--disp);letter-spacing:var(--dl)}.nx i{font-style:normal;color:var(--ink2)}
.nx:hover b{color:var(--m)}
.nx b:after{content:"";display:inline-block;width:.42em;height:.42em;margin-left:.3em;border-right:2px solid currentColor;border-top:2px solid currentColor;transform:translateY(-.08em) rotate(45deg)}
/* footer */
.fc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px;flex:1 1 100vw}
.fc h2{font:500 14px/1 HK,sans-serif;opacity:.8;margin-bottom:8px}
.fc ul{display:grid}.foot .fl span,.foot .fc span{margin:0}.fl{display:flex;align-items:center;gap:18px;margin-top:28px;flex:1 1 100vw}.fl .brand svg{width:26px;height:26px}.fl span{opacity:.85}
/* other parts */
.kept2{padding:clamp(56px,6vw,88px) 0;background:var(--blush)}
.k2c{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,520px);column-gap:clamp(36px,5vw,80px)}
.k2c ul{display:grid;gap:18px}.k2c li{border-top:1px solid var(--ink);padding-top:14px}.k2c b{display:block;font:500 18px/1.25 HK,sans-serif}.k2c span{display:block;color:var(--ink2);margin-top:4px}
.chs{padding:clamp(56px,6vw,88px) 0}
.chg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:28px}
.chg li{border-top:1px solid var(--ink);padding-top:14px}.chg b{font:400 22px/1.2 NR,Georgia,serif}.chg p{color:var(--ink2);margin-top:6px}
.incl{padding:clamp(56px,6vw,88px) 0}
.rules6{padding:clamp(56px,6vw,88px) 0}
.six{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:36px clamp(28px,4vw,56px);counter-reset:r6}
.six li{counter-increment:r6;border-top:1px solid var(--ink);padding-top:16px}.six li:before{content:counter(r6);display:block;font:400 28px/1 NR,Georgia,serif;color:var(--m);margin-bottom:10px}
.six h2{font:500 18px/1.3 HK,sans-serif}.six p{color:var(--ink2);margin-top:6px}.six a{color:var(--m);text-decoration:underline;text-underline-offset:4px}
.hlp .hg2{display:grid;grid-template-columns:240px minmax(0,1fr);column-gap:40px;padding:28px 0;border-top:1px solid var(--ink)}
.hlp .hg2 h2{font:var(--dw) 28px/1.1 var(--disp)}.hlp .hg2 h2 a:hover{color:var(--m)}
.hlp details:last-child{border-bottom:0}
.morning{background:var(--blush)}
.morning .mt .tag{margin-bottom:18px}
@media (max-width:1180px){.nav .r{gap:18px}}
@media (max-width:1020px){
 .nav .r>.nl,.nav .r>details.pm{display:none}.nav .r>.login{display:none}
 details.mm{display:block}
 .mp{top:80px}
 .ph .pg{display:block;padding-bottom:56px}.ps{margin-top:36px}
 .bkg,.k2c{display:block}
 .pn{grid-template-columns:minmax(0,1fr);row-gap:24px}.pv .paper{margin-left:0}
 .chg{grid-template-columns:repeat(2,minmax(0,1fr))}.six{grid-template-columns:repeat(2,minmax(0,1fr))}
 .hlp .hg2{grid-template-columns:minmax(0,1fr);row-gap:12px}
}
@media (max-width:760px){
 .a-in{grid-template-columns:minmax(0,1fr);min-height:0}.a-rail{display:none}
 .a-sale .a-list,.a-orders .a-from,.a-reply .a-from{display:none}
 .a-split{grid-template-columns:minmax(0,1fr)}
 .a-cols{grid-template-columns:minmax(0,1fr)}.a-side{display:flex;flex-wrap:wrap}.a-side li{gap:4px}
 .a-kpi{grid-template-columns:repeat(2,minmax(0,1fr))}.a-kpi p:last-child{display:none}
 .a-ir{grid-template-columns:88px minmax(0,1fr) 70px}.a-ir span:nth-child(4){display:none}
 .a-kinds li{flex-direction:column;align-items:flex-start;gap:4px}
}
@media (max-width:700px){
 .mp{top:54px}
 .ph{padding-top:54px}.ph .pg{padding-top:8px;padding-bottom:40px}.ph h1{font-size:clamp(34px,10vw,42px)}
 .tl3{grid-template-columns:minmax(0,1fr);gap:0}.tl3 label{padding:8px 0 0}.tl3 i{margin-top:8px}
 .tp{margin-top:16px;padding:20px 16px}.pn{min-height:0}.pt2 p{font-size:16px}
 .tabsec,.how,.never,.kept2,.chs,.incl,.rules6{padding:44px 0}
 .steps,.chg,.six,.fc{grid-template-columns:minmax(0,1fr)}
 .nx{grid-template-columns:minmax(0,1fr)}.nx span{grid-row:auto}
 .fc{gap:20px}
}
/* V6's shape (2026-12-08): Home's sections, and the openings every page shares */
.hnote{font-size:14px;opacity:.86;margin-top:16px}
.film{padding:clamp(72px,8vw,120px) 0 clamp(64px,7vw,104px)}
.fl2{margin-top:clamp(32px,4vw,52px)}
.fbox{padding:clamp(28px,4vw,56px) clamp(20px,5vw,88px);border-radius:6px;background:linear-gradient(140deg,var(--blush) 0,var(--blush2) 900px)}
.fbox .app{max-width:1000px;margin:0 auto}.fbox .a-in{min-height:520px}
.fsteps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));column-gap:clamp(20px,3vw,40px);margin-top:30px}
.fsteps li{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:10px;align-items:baseline;align-content:start}
.fb{grid-column:1/-1;display:block;position:relative;height:2px;background:var(--line);margin-bottom:16px}.fb i{position:absolute;inset:0;background:var(--m)}
.fsteps small{font:500 14px/1 HK,sans-serif;color:var(--m)}.fsteps b{font:var(--dw) 22px/1.1 var(--disp);letter-spacing:-.015em}
.fsteps p{grid-column:1/-1;font-size:16px;color:var(--ink2);margin-top:6px;max-width:22em}
.film .acts,.rest6 .acts,.rl6 .acts{margin-top:clamp(32px,3.6vw,48px)}
.bk6{padding:clamp(72px,8vw,120px) 0 clamp(56px,6vw,88px);background:var(--blush)}
.bl3{margin-top:clamp(28px,3vw,40px);border-top:1px solid var(--line)}
.bl3 li{position:relative;padding:18px 0 20px 28px;border-bottom:1px solid var(--line)}
.bl3 li:before{content:"";position:absolute;left:0;top:27px;width:9px;height:9px;border:1.5px solid var(--m)}.bl3 li:first-child:before{background:var(--m)}
.bl3 b{display:block;font:500 22px/1.2 HK,sans-serif;letter-spacing:-.012em}.bl3 span{display:block;font-size:16px;color:var(--ink2);margin-top:4px;max-width:30em}
.stack{position:relative}
.stack:before,.stack:after{content:"";position:absolute;inset:0;background:#fff;border-radius:10px;box-shadow:0 0 0 1px rgba(60,10,40,.08),0 30px 60px -36px rgba(90,10,55,.45)}
.stack:before{transform:translate(-26px,36px) rotate(-3deg)}.stack:after{transform:translate(20px,20px) rotate(2deg)}
.stack .app{position:relative;z-index:1}
.b4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));column-gap:clamp(24px,3vw,44px);margin-top:clamp(64px,7vw,96px)}
.b4 li{border-top:1px solid var(--ink);padding-top:14px}.b4 b{display:block;font:500 18px/1.25 HK,sans-serif}.b4 span{display:block;font-size:16px;color:var(--ink2);margin-top:4px}
.bk6 .acts{margin-top:24px}
.rest6{padding:clamp(72px,8vw,120px) 0 clamp(64px,7vw,104px)}
.rest6 .h2{max-width:15em}
.sub6{font:500 16px/1.3 HK,sans-serif;color:var(--m);margin:clamp(40px,4.4vw,60px) 0 16px}
.g6{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:clamp(28px,4vw,56px)}
.g6 li,.g3 li{padding:22px 0 28px;border-top:1px solid var(--line)}
.g6 small,.g3 small{display:block;font-size:14px;color:var(--ink3)}
.g6 q,.g3 q{display:block;font:italic 400 28px/1.15 NR,Georgia,serif;letter-spacing:-.015em;margin:10px 0 16px;quotes:"\\201C" "\\201D"}
.g6 q[lang]{font-style:normal}
.g6 b,.g3 b{display:block;font:500 18px/1.3 HK,sans-serif}.g6 p,.g3 p{font-size:16px;color:var(--ink2);margin-top:4px;max-width:24em}
.ys{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,480px);column-gap:clamp(40px,7vw,110px);align-items:start}
.ysr{padding-top:72px}.cap2{font-size:14px;color:var(--ink3);margin-top:24px}
.acts.mid{justify-content:center;margin-top:clamp(36px,4vw,56px)}
.rl6{padding:clamp(72px,8vw,120px) 0 clamp(56px,6vw,88px)}
.r6{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,640px);column-gap:clamp(40px,6vw,96px);align-items:start}
.r6t{padding-top:24px}
.dial.v{margin-top:0}.dial.v .ch{grid-template-columns:minmax(0,1fr)}.dial.v .out ul{grid-template-columns:repeat(2,minmax(0,1fr))}
.rl6 .six{margin-top:clamp(48px,5vw,72px)}.six h3{font:500 18px/1.3 HK,sans-serif}
.price .h2{max-width:8em}.pnote{font-size:18px;color:var(--ink2);margin-top:26px;max-width:26em}
.bill{position:relative;background:#fff;border-radius:4px;padding:30px 32px 30px;transform:rotate(1deg);box-shadow:0 0 0 1px rgba(60,10,40,.07),0 40px 70px -40px rgba(90,10,55,.5)}
.bh{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding-bottom:14px;border-bottom:1px solid var(--ink)}.bh b{font:400 28px/1 NR,Georgia,serif;letter-spacing:-.02em}.bh span{font-size:14px;color:var(--ink3)}
.bill li{display:flex;justify-content:space-between;gap:16px;padding:11px 0;border-bottom:1px solid var(--line);font-size:16px}.bill li span:last-child{color:var(--ink3);white-space:nowrap}
.btot{display:flex;justify-content:space-between;align-items:baseline;padding-top:16px}.btot span{font-weight:500}.btot b{font:400 28px/1 NR,Georgia,serif}
.bf{font-size:14px;color:var(--ink3);margin-top:14px;max-width:19em;min-height:64px}
.bseal{position:absolute;right:28px;bottom:24px;width:72px;transform:rotate(-8deg);filter:url(#ink2)}.bseal svg{width:72px;height:72px;display:block}
.qa{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,760px);column-gap:clamp(40px,6vw,96px);align-items:start}
.ql .acts{margin-top:20px}
.nv{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,560px);column-gap:clamp(40px,6vw,96px);align-items:end;max-width:none;padding:28px 0 0;border:0;border-top:1px solid var(--ink);border-radius:0;transform:none}
.nv .tag{color:var(--ink2);margin-bottom:18px}.nv .lead{margin:0;font-size:18px}
.tl3 i{margin:0 0 14px}.tl3 small{font:500 14px/1 HK,sans-serif;color:var(--m);margin-right:10px}
.tp{margin-top:36px;padding:0;background:none;border-radius:0}
.pv{padding:clamp(24px,3.4vw,48px);border-radius:6px;background:linear-gradient(140deg,var(--blush) 0,var(--blush2) 700px)}
.papers .paid .to{padding-bottom:0}.papers .paid{padding-bottom:62px}.papers .paid .stamp{top:auto;bottom:12px;left:16px;right:auto;width:84px;height:42px;font-size:18px}
.howstart{padding:clamp(56px,6vw,88px) 0}
.hs2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,560px);column-gap:clamp(40px,6vw,96px);align-items:start}
.howstart .note{font-size:16px;color:var(--ink2);margin-top:14px}
.incl .kept{margin-top:clamp(28px,3vw,40px)}
@media (max-width:1020px){
 .fsteps{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:22px}
 .stack{margin-top:48px}
 .g6{grid-template-columns:repeat(2,minmax(0,1fr))}.b4{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:24px}
 .ys{grid-template-columns:minmax(0,1fr) minmax(0,380px);column-gap:40px}
 .r6,.qa,.nv,.hs2{display:block}.dial.v{margin-top:28px}.ql{margin-top:24px}.nv .lead{margin-top:14px}.hs2>div+div{margin-top:24px}
}
@media (max-width:700px){
 .film,.bk6,.rest6,.rl6,.howstart{padding:48px 0}
 .fbox{padding:12px 8px}.fbox .a-in{min-height:0}.fsteps{margin-top:22px}.fsteps p{font-size:14px}
 .bl3 b{font-size:18px}.stack:before,.stack:after{display:none}.stack{margin-top:32px}
 .g6,.b4{display:block}.b4 li{margin-top:18px}.g6 q,.g3 q{font-size:24px}
 .ys{display:block}.ysr{padding-top:16px}
 .dial.v .out ul{display:block}
 .bill{transform:none;margin-top:32px;padding:22px 20px 24px}.bseal{right:18px;bottom:18px;width:56px}.bseal svg{width:56px;height:56px}
 .pv{padding:18px 14px}
}
@media (prefers-reduced-motion:reduce){.js .rv,.js .steps li{transition:none;opacity:1;transform:none}.js .sw .wire path{stroke-dashoffset:0;transition:none}.tabs.run i:after{animation:none}details.pm[open] .panel{animation:none}}
`;
