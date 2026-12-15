export const SETTINGS_AREA_CSS=`
.settings-area{max-width:100%;margin-inline:auto;}
.sa-content{min-width:0;max-width:var(--measure-column);}
.sa-content>h1.page{margin-top:0;}
.sa-content .lede{max-width:var(--measure-prose);}
.sa-index-list{list-style:none;padding:0;margin-block:var(--space-32);}
.sa-index-list li{border-top:1px solid var(--color-border);}
.sa-index-list a{display:flex;align-items:center;justify-content:space-between;gap:var(--space-24);padding-block:var(--space-24);text-decoration:none;font-weight:600;}
.sa-index-list svg{width:18px;flex:none;}
.sa-description{display:block;color:var(--color-ink-secondary);font-weight:400;font-size:var(--font-size-small);margin-top:var(--space-8);}
.settings-area .scard,.settings-area .card{box-shadow:none;border-inline:0;border-radius:0;background:transparent;}
.settings-area .sgroup{margin-block:var(--space-32);}
.settings-area .srow{padding-inline:0;}
.settings-area .setrow{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-12);padding-block:var(--space-24);}
.settings-area .setrow .fr-c{width:100%;min-width:0;}
.settings-area input:not([type=checkbox]):not([type=radio]),.settings-area select,.settings-area textarea{max-width:100%;}
.settings-area textarea{width:100%;}
.settings-area .btn{min-height:44px;background:var(--color-ink);color:var(--color-surface);border-color:var(--color-ink);}
.settings-area .ch-screen .code{font-size:var(--font-size-small);letter-spacing:normal;white-space:pre-wrap;overflow-wrap:anywhere;}
.settings-area form{max-width:100%;}
.settings-area .block{padding-block:var(--space-24);border-top:1px solid var(--color-border);}
.sa-subject{margin-block:var(--space-32);padding-top:var(--space-24);border-top:1px solid var(--color-border);}
.sa-subject h2{font-size:var(--font-size-title);}
.owner-shell main .set-tech>summary h2{font-size:var(--font-size-base);}
.ch-cold{margin:var(--space-4) 0 var(--space-12);font-size:var(--font-size-small);color:var(--color-ink-secondary);}
.shop-steps{padding-inline-start:var(--space-24);margin-block:var(--space-12);}
.shop-steps li{margin-block:var(--space-8);}
.ch-need{margin:0 0 var(--space-12);}
.sa-subject>summary{min-height:44px;scroll-margin-block-start:var(--space-24);}
.sa-sum{display:flex;flex-direction:column;gap:var(--space-4);min-width:0;}
.sa-sname{font-weight:600;}
.sa-now{font-size:var(--font-size-small);color:var(--color-ink-secondary);overflow-wrap:anywhere;}
.sa-body{padding-top:var(--space-16);}
.sa-body:focus{outline:none;}
.sa-body:focus-visible{outline:2px solid transparent;outline-offset:2px;box-shadow:0 0 12px 1px var(--color-focus-edge) !important;}
.settings-area .btn.danger{background:transparent;color:var(--color-ink);border-color:var(--color-ink);}
.settings-area :is(.certlist,.actrow) .btn{background:transparent;color:var(--color-ink);border:1px solid var(--color-ink);}
.cert-more{margin-block:var(--space-16);}
.cert-more>summary{cursor:pointer;list-style:none;inline-size:fit-content;}
.cert-more>summary::-webkit-details-marker{display:none;}
.cert-more[open]>summary{margin-block-end:var(--space-8);}
.sa-value{margin-block:var(--space-24);}
.sa-value dt{color:var(--color-ink-secondary);font-size:var(--font-size-small);}
.sa-value dd{margin:var(--space-8) 0 var(--space-24);overflow-wrap:anywhere;}
.sa-logout{margin-top:var(--space-32);}
.sa-menu{margin-block:var(--space-24) 0;}
.sa-menu-h{margin:0;font-size:var(--font-size-small);font-weight:500;color:var(--color-ink-secondary);}
.sa-menu .sa-index-list{margin-block:var(--space-8) 0;}
.sa-menu .sa-index-list a{padding-block:var(--space-12);min-height:44px;font-weight:500;}
.sa-menu .sa-index-list li:last-child{border-bottom:1px solid var(--color-border);}
.sa-menu-name{display:flex;align-items:center;gap:var(--space-12);min-width:0;}
.sa-menu-name svg{inline-size:20px;block-size:20px;flex:none;}
.sa-menu-words{display:flex;flex-direction:column;gap:var(--space-4);min-width:0;}
.sa-menu-desc{font-size:var(--font-size-caption);font-weight:400;color:var(--color-ink-secondary);}
.sa-menu-end{display:flex;align-items:center;gap:var(--space-12);flex:none;}
.sa-menu-end .sr-value{order:0;flex-basis:auto;max-width:100%;white-space:nowrap;}
/* The settings page template (rule 104): a title and one line, sections of rows, one Save at the end of the form,
   the danger zone last. Every settings page is made of these parts. */
.set-form{margin:0;}
.set-sec{margin-block:var(--space-32) 0;padding-block-start:var(--space-16);border-block-start:1px solid var(--color-border);}
.set-h{margin:0;font-size:var(--font-size-title);font-weight:600;color:var(--color-ink);}
.set-help{margin:var(--space-4) 0 0;font-size:var(--font-size-small);color:var(--color-ink-secondary);max-width:var(--measure-prose);}
.set-rows{margin-block-start:var(--space-8);}
.set-rows>.setrow{padding-inline:0;}
.set-rows>.setrow+.setrow{border-block-start:1px solid var(--color-border);}
.settings-area .set-rows>.setrow{padding-block:var(--space-12);}
.set-need{display:inline-block;margin-inline-start:var(--space-4);padding:0 var(--space-8);border:1px solid var(--color-ink);border-radius:var(--radius-chip);font-size:var(--font-size-caption);font-weight:600;color:var(--color-ink);}
.set-note{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--space-8) var(--space-16);margin:var(--space-16) 0;padding:var(--space-8) var(--space-12);background:var(--color-surface);border:1px solid var(--color-border);border-inline-start:3px solid var(--color-ink);border-radius:var(--radius-control);font-size:var(--font-size-small);}
.set-note>span{flex:1 1 16em;min-width:0;}
.set-note>a{ display:inline-flex;align-items:center;min-height:44px;font-weight:500; }
.set-save{display:flex;flex-wrap:wrap;gap:var(--space-8);margin-block:var(--space-32) 0;padding-block-start:var(--space-16);border-block-start:1px solid var(--color-border);}
.set-act{display:inline-flex;margin:0;}
.tg-pick{gap:var(--space-8);align-items:center;flex-wrap:nowrap;}.tg-pick .btn{white-space:nowrap;flex:none;}.tg-pick select{min-inline-size:0;}
.tg-recap-text{margin-block:var(--space-8) 0;}
.set-switch{display:inline-flex;align-items:center;gap:var(--space-8);min-block-size:var(--control-button);padding:0;border:0;background:transparent;color:var(--color-ink);font:inherit;font-size:var(--font-size-small);cursor:pointer;}
.set-switch:disabled{cursor:default;opacity:.5;}
.set-track{position:relative;flex:none;inline-size:40px;block-size:24px;border-radius:var(--radius-chip);background:var(--color-control-line);}
.set-track::after{content:"";position:absolute;inset-block-start:3px;inset-inline-start:3px;inline-size:18px;block-size:18px;border-radius:var(--radius-chip);background:var(--color-surface);}
.set-switch[aria-checked="true"] .set-track{background:var(--color-ink);}
.set-switch[aria-checked="true"] .set-track::after{inset-inline-start:19px;}
.set-switch:focus-visible{outline:2px solid transparent;outline-offset:2px;box-shadow:0 0 12px 1px var(--color-focus-edge) !important;border-radius:var(--radius-control);}
.set-danger{margin-block-start:var(--space-12);padding-inline:var(--space-16);border:1.5px solid var(--color-warn);border-radius:var(--radius-card);}
.set-danger-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--space-8) var(--space-16);padding-block:var(--space-12);}
.set-danger-row+.set-danger-row{border-block-start:1px solid var(--color-border);}
.set-danger-row>.fr-l{flex:1 1 16em;padding:0;}
.set-list{display:flex;flex-direction:column;gap:var(--space-12);}
.set-find{display:block;max-width:var(--measure-form);}
.set-find[hidden]{display:none;}
.set-find input{width:100%;}
.set-list [data-row][hidden]{display:none;}
.set-list>.btn{align-self:flex-start;}
.set-list>.btn[hidden]{display:none;}
.set-none{margin:0;}
.set-pick{width:100%;}
/* Settings, Assistant (rule 104): Reply permissions, Name and identity, Promises and words. */
.as-said{display:block;font-weight:600;}
.set-rows>.levels{margin:var(--space-12) 0 0;padding:0;border:0;min-width:0;}
.set-rows>.rows{margin-block:var(--space-8) 0;}
.as-force{margin:var(--space-8) 0 0;font-size:var(--font-size-small);font-weight:600;}
.set-rows>.set-help{margin-block-start:var(--space-12);}
.set-rows>.set-act{margin-block-start:var(--space-8);}
.set-rows>.team-table{margin-top:var(--space-8);}
.team-table .as-act{text-align:end;white-space:nowrap;}
.team-table .as-act .set-act+.set-act,.team-table .as-act .deeper+.set-act{margin-inline-start:var(--space-8);}
.settings-area .as-act .btn,.settings-area .set-note .set-act .btn,.settings-area .set-rows>.set-act .btn,.settings-area .set-add .btn{background:transparent;color:var(--color-ink);border:1px solid var(--color-ink);}
.as-lock{font-size:var(--font-size-small);color:var(--color-ink-secondary);white-space:normal;}
.as-earned{display:block;margin-top:var(--space-4);font-size:var(--font-size-caption);color:var(--color-ink-secondary);}
.as-conds{list-style:none;margin:var(--space-8) 0 0;padding:0;font-size:var(--font-size-small);}
.set-add{margin:var(--space-8) 0 0;}
.as-disclosure{margin:0;padding:var(--space-12) var(--space-16);border-inline-start:3px solid var(--color-border);background:var(--color-surface);max-inline-size:var(--measure-prose);}
.as-disclosure>p{margin:0;}
.as-add{margin-block-start:var(--space-16);}
.as-add>summary.btn{display:inline-flex;align-items:center;min-block-size:44px;background:transparent;color:var(--color-ink);border:1px solid var(--color-ink);}
.set-add>.setrow{padding-inline:0;padding-block:var(--space-12);}
.set-add>.setrow+.setrow{border-block-start:1px solid var(--color-border);}
.set-add>.fr-acts{padding-inline:0;}
.set-rows>.fnever{margin-block:var(--space-12) 0;}
@media(min-width:721px){.settings-area .set-add>.setrow{grid-template-columns:minmax(0,22rem) minmax(0,34rem);gap:var(--space-8) var(--space-24);}}
@media(max-width:600px){.team-table .as-act{text-align:start;white-space:normal;}.team-table .as-act:empty{display:none;}}
@media(min-width:721px){.settings-area .set-rows>.setrow{grid-template-columns:minmax(0,22rem) minmax(0,34rem);gap:var(--space-8) var(--space-24);}.settings-area .set-rows .fr-l{padding-top:var(--space-8);}}
@media(max-width:720px){.set-switch{min-block-size:44px;min-inline-size:44px;}.set-save .btn{flex:1 1 auto;}.set-danger-row .set-act,.set-danger-row .set-act .btn{flex:1 1 auto;}}
.ch-states{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-8) var(--space-16);margin-top:var(--space-12);}
.ch-one{display:flex;flex-wrap:wrap;align-items:baseline;}
.ch-state{display:flex;flex-direction:column;gap:var(--space-4);min-width:0;}
.ch-k{font-size:var(--font-size-caption);color:var(--color-ink-secondary);}
.ch-state .sr-value,.ch-v{max-width:100%;margin:0;text-align:start;font-size:var(--font-size-small);overflow-wrap:anywhere;}
.ch-v{color:var(--color-ink);}
.ch-next{margin-top:var(--space-12);font-size:var(--font-size-small);font-weight:600;color:var(--color-ink);}
.ch-code{margin-block:var(--space-16);}
.ch-tools{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-8) var(--space-16);margin-top:var(--space-12);}
.settings-area .ch-tools .btn{display:inline-flex;align-items:center;gap:var(--space-8);background:transparent;color:var(--color-ink);border:1px solid var(--color-ink);}
.ch-tools a{display:inline-flex;align-items:center;gap:var(--space-8);min-height:44px;}
.ch-tools svg{inline-size:18px;block-size:18px;flex:none;}
.ch-said:empty{display:none;}
.help-step>summary h2{margin:0;font-size:var(--font-size-base);}
.help-step .sa-body>:first-child{margin-top:0;}
.sa-subject.help-step{margin-block:0;padding-top:var(--space-8);}
.sa-subject.help-step+.sa-subject.help-step{margin-top:var(--space-8);}
.sa-vh{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}
.biz-scope{margin-block:var(--space-16) 0;color:var(--color-ink-secondary);}
.set-rows>.fr-acts{padding-inline:0;}
.settings-area .setrow:has(input[type=checkbox]) label.fr-name{display:flex;align-items:center;min-height:44px;}
/* Jury fix D (S5 phone check) — a row whose only control is one tick: the tick beside its name, on one line, at every width. */
.settings-area .set-rows>.setrow:has(>.fr-c>:is(.chkbox,input[type=checkbox]):only-child){grid-template-columns:auto minmax(0,1fr);align-items:center;}.settings-area .set-rows>.setrow:has(>.fr-c>:is(.chkbox,input[type=checkbox]):only-child)>.fr-c{order:-1;}.settings-area .set-rows>.setrow:has(>.fr-c>:is(.chkbox,input[type=checkbox]):only-child) .fr-l{padding-top:0;}
.settings-area .set-rows>.setrow:has(>.fr-c>.chkbox:only-child) .chkbox>span{display:none;}.settings-area .set-rows>.setrow:has(>.fr-c>:is(.chkbox,input[type=checkbox]):only-child) .fr-c{justify-content:center;}
.biz-door{margin:var(--space-12) 0 0;}
.settings-area h3.sgroup-h{font-size:var(--font-size-base);font-weight:600;color:var(--color-ink);margin-block:var(--space-24) var(--space-8);}
.settings-area .closures .btn{background:transparent;color:var(--color-ink);border:1px solid var(--color-ink);}
.team-table{width:100%;border-collapse:collapse;margin-top:var(--space-16);}
.team-table th,.team-table td{padding:var(--space-12) var(--space-8);text-align:start;vertical-align:top;border-top:1px solid var(--color-border);}
.team-table thead th{font-size:var(--font-size-small);font-weight:600;color:var(--color-ink-secondary);border-top:0;padding-top:0;}
.team-table tbody th{font-weight:400;}
.team-table td{font-size:var(--font-size-small);overflow-wrap:anywhere;}
.team-table .tm-edit td{border-top:0;padding-top:0;}
.tm-k{display:none;}
.team-edit>summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-size:var(--font-size-small);}
.tm-body{padding-block:var(--space-8) var(--space-16);}
.tm-role{margin:0 0 var(--space-12);}
.tm-remove p{margin:0 0 var(--space-12);max-width:var(--measure-prose);}
.settings-area .tm-remove .btn,.settings-area .team-avail .btn{background:transparent;color:var(--color-ink);border:1px solid var(--color-ink);}
.team-add>summary h2{margin:0;font-size:var(--font-size-title);}
.sa-subject.team-add{margin-block:0;padding-top:0;border-top:0;}
.tm-rolerow{display:block;}
.tm-roles{border:0;margin:0;padding:0;display:flex;flex-direction:column;gap:var(--space-4);min-width:0;}
.tm-roles legend{font-weight:600;margin-bottom:var(--space-8);padding:0;}
.tm-choice{display:flex;align-items:center;gap:var(--space-12);min-height:44px;}
.tm-choice input{flex:none;}
.team-roles h3,.team-avail h3{font-size:var(--font-size-base);font-weight:600;margin-block:var(--space-24) var(--space-4);}
.team-avail .turn{display:flex;flex-wrap:wrap;align-items:flex-end;gap:var(--space-12) var(--space-24);width:100%;}
.team-avail .turn .person{flex:1 1 12em;align-self:center;}
.turn-away{display:flex;flex-direction:column;gap:var(--space-4);}
.turn-switch{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-12);margin-block:var(--space-12);}
.dr-close{flex:1 1 100%;}.dr-close .set-act{display:flex;flex-wrap:wrap;align-items:flex-end;gap:var(--space-8) var(--space-16);}.dr-close .fld{flex:1 1 14em;margin:0;}
.dr-index ul{display:flex;flex-wrap:wrap;gap:0 var(--space-24);list-style:none;margin:0 0 var(--space-8);padding:0;}
.dr-index a{ display:inline-flex;align-items:center;min-height:44px;font-weight:600; }
.dr-index-h{margin:0;font-size:var(--font-size-small);color:var(--color-ink-secondary);}
.dr-short{margin:0 0 var(--space-8);max-width:var(--measure-prose);}
.sa-subject.data-review{margin-block:var(--space-8) 0;padding-top:0;border-top:0;}
.data-review>summary{display:flex;align-items:center;cursor:pointer;font-weight:600;}
.data-review .sa-body>.lede:first-child{margin-top:var(--space-8);}
.settings-area .btn.hist-quiet{background:transparent;color:var(--color-ink);border:1px solid var(--color-ink);}
.settings-area .btn.second{background:transparent;color:var(--color-ink);border:1px solid var(--color-ink);}
.hist-team .row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--space-8) var(--space-16);}
.quiet-pair{display:flex;flex-wrap:wrap;gap:var(--space-12) var(--space-24);}
.quiet-one{display:flex;flex-direction:column;gap:var(--space-4);flex:1 1 10em;min-width:0;}
.ways-after{margin-top:var(--space-12);}
@media(max-width:600px){.team-table thead{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);}.team-table,.team-table tbody,.team-table tr,.team-table th,.team-table td{display:block;}.team-table tr.tm{border-top:1px solid var(--color-border);padding-block:var(--space-12) var(--space-4);}.team-table th,.team-table td{border:0;padding:var(--space-4) 0;}.team-table .tm-edit td{padding:0 0 var(--space-8);}.tm-k{display:inline;color:var(--color-ink-secondary);margin-inline-end:var(--space-8);}}
/* Jury fix D (S5 phone check) — a certification is a name and its switch: one line on a phone too, the switch at the end. */
@media(max-width:600px){.team-table.as-certs tr.tm{display:flex;align-items:center;justify-content:space-between;gap:var(--space-12);padding-block:0;}.team-table.as-certs th,.team-table.as-certs td{padding-block:0;}.team-table.as-certs th{flex:1 1 auto;min-width:0;}.team-table.as-certs td.as-act{flex:0 0 auto;text-align:end;}}
@media(max-width:600px){.team-table.role-table td{display:inline-block;inline-size:50%;vertical-align:top;}}
/* Rule 184 — on a phone the roles table is one ruled block per ability, as the rule above meant: the shell's table cells (padding, a rule under each) outranked it, so every cell was its own ruled line. */
@media(max-width:600px){.owner-shell main .team-table.role-table :is(th,td){border:0;padding:var(--space-4) 0;}}
@media(max-width:1100px){.sa-content{max-width:none;}}
@media(max-width:600px){.settings-area .sr-menu{flex-wrap:wrap;}.settings-area .sform,.settings-area .pform{width:100%;}.settings-area .dparts{max-width:100%;}.settings-area .people-perms{flex-wrap:wrap;}.ch-states{grid-template-columns:minmax(0,1fr);gap:var(--space-8);}.ch-state{flex-direction:row;justify-content:space-between;gap:var(--space-12);}.ch-state .sr-value,.ch-v{text-align:end;}}
.settings-area .set-rows>.setrow.wk-day{display:grid;grid-template-columns:minmax(0,4.5rem) minmax(0,1fr);align-items:center;}.settings-area .wk-day abbr{text-decoration:none;}.settings-area .set-rows>.setrow.wk-day .fr-c.wk-c{display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;gap:var(--space-8);}.settings-area .set-rows>.setrow.wk-day .wk-c input[type=time]{width:auto;min-width:0;max-width:10rem;flex:1 1 0;padding-inline:var(--space-8);}@media(max-width:600px){.settings-area .wk-c input[type=time]::-webkit-calendar-picker-indicator{display:none;}.settings-area .set-rows>.setrow.wk-day .fr-c.wk-c{gap:var(--space-4);}}.settings-area .wk-open{display:inline-flex;align-items:center;gap:var(--space-8);min-height:44px;min-width:6rem;}
.ss-form{margin-block:var(--space-16) 0;}.ss-label{display:block;font-size:var(--font-size-small);color:var(--color-ink-secondary);margin-block-end:var(--space-8);}.ss-row{display:flex;gap:var(--space-8);align-items:stretch;}.ss-row input{flex:1 1 auto;min-width:0;min-height:44px;}.ss-row .btn{flex:none;min-height:44px;}.ss-results{margin-block:var(--space-16) 0;}.ss-results>p{margin-block:var(--space-12) 0;}.settings-area :target{scroll-margin-block-start:var(--space-48);}
/* Jury fix D (S5 phone check) — an add form that waits behind its button. */
.set-addfold{margin-block:var(--space-12);}.set-addfold>summary{display:inline-flex;list-style:none;}.set-addfold>summary::-webkit-details-marker{display:none;}.set-addfold[open]>summary{margin-block-end:var(--space-8);}
/* Jury fix D (S5 phone check) — How you sell's two "not stated yet" panels sit tight, so every field stays within a phone screen of the one Save. */
#selling-form .empty.notset{padding-block:var(--space-8);margin-bottom:var(--space-8);}
/* Rule 173 — Your website: the look's fields beside a drawn preview of the window and its button. */
.ws-grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:var(--space-24);align-items:start;}
@media (max-width:900px){.ws-grid{grid-template-columns:minmax(0,1fr);}}
.ws-opts{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-8) var(--space-16);}
.ws-opt{display:inline-flex;align-items:center;gap:var(--space-8);min-height:44px;}
.ws-opts:not(:has(input[value=own]:checked)) .ws-color{display:none;}
.settings-area .ws-color{inline-size:44px;min-inline-size:44px;block-size:44px;padding:var(--space-4);border:1px solid var(--color-border);border-radius:var(--radius-chip);background:var(--color-surface);cursor:pointer;}
.ws-color::-webkit-color-swatch-wrapper{padding:0;}
.ws-color::-webkit-color-swatch{border:0;border-radius:var(--radius-chip);}
.ws-color::-moz-color-swatch{border:0;border-radius:var(--radius-chip);}
.ws-qs{display:grid;gap:var(--space-8);}
.ws-prev{position:relative;margin:0;padding:var(--space-16) var(--space-16) 84px;border-radius:var(--radius-panel);background:var(--color-paper);border:1px solid var(--color-border);}
.ws-win{display:flex;flex-direction:column;border-radius:var(--radius-card);background:var(--color-surface);box-shadow:var(--shadow-lift2);overflow:hidden;}
.ws-head{display:flex;align-items:center;gap:var(--space-12);padding:var(--space-12) var(--space-16);background:var(--color-ink);color:var(--color-surface);font-weight:600;}
.ws-head.ink-dark{color:var(--color-ink);}
.ws-head.ink-light{color:var(--color-surface);}
.ws-logo{display:inline-grid;place-items:center;inline-size:32px;block-size:32px;flex:none;border-radius:var(--radius-chip);background:var(--color-surface);color:var(--color-ink);object-fit:cover;font-size:var(--font-size-small);}
.ws-body{padding:var(--space-16);min-block-size:120px;}
.ws-hi{margin:0;padding:var(--space-8) var(--space-12);border-radius:var(--radius-card);background:var(--color-paper);max-inline-size:85%;}
.ws-asks{display:flex;flex-wrap:wrap;gap:var(--space-8);margin-top:var(--space-12);}
.ws-ask{padding:var(--space-4) var(--space-12);border:1px solid var(--color-ink);border-radius:var(--radius-chip);font-size:var(--font-size-small);}
.ws-box{margin:0 var(--space-12) var(--space-12);padding:var(--space-8) var(--space-12);border:1px solid var(--color-border);border-radius:var(--radius-chip);color:var(--color-ink-secondary);font-size:var(--font-size-small);}
.ws-btn{position:absolute;inset-block-end:var(--space-16);inset-inline-end:var(--space-16);display:grid;place-items:center;inline-size:52px;block-size:52px;border-radius:var(--radius-panel);background:var(--color-surface);color:var(--color-ink);box-shadow:var(--shadow-lift2);}
.ws-prev.left .ws-btn{inset-inline-end:auto;inset-inline-start:var(--space-16);}
.ws-prev figcaption{position:absolute;inset-block-end:var(--space-24);inset-inline:var(--space-16) 84px;}
.ws-prev.left figcaption{inset-inline:84px var(--space-16);}
.ws-steps{margin-block:var(--space-16);}
.ws-check{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-12);margin-top:var(--space-16);}
.ws-check .btn{display:inline-flex;align-items:center;gap:var(--space-8);}
.ws-check svg{inline-size:18px;block-size:18px;}
.ws-said{margin:0;}
.ws-pages{margin-block:var(--space-12);}
.ws-page{display:flex;align-items:center;justify-content:space-between;gap:var(--space-12);min-block-size:44px;}
.ws-path{overflow-wrap:anywhere;}
.ws-clashes{margin-block:var(--space-16);}
.ws-clash{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--space-12) var(--space-16);padding:var(--space-16);margin-block-end:var(--space-12);border:1px solid var(--color-border);border-radius:var(--radius-card);background:var(--color-surface);}
.ws-said2 p{margin:var(--space-4) 0 0;}
.ws-keep{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:var(--space-8);}
@media (max-width:640px){.ws-clash{grid-template-columns:minmax(0,1fr);}}
.own-key-remove{margin-block-start:var(--space-12);}
`;

