import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import type { Viewer } from '../../core/conversation/people.js';
import { aloneNow } from '../../core/conversation/aloneNow.js';
import { autonomyReleased } from '../../core/conversation/disclosure.js';
import type { EmployeeProfile, HerContext } from './employee.js';
import { aloneInForce } from './employee.js';
import { sendingMark, sendingStateOf } from './sendingStatus.js';
import { t, tn, assistantName, needsYouCount } from './say.js';
import { esc } from './layout.js';
import { GO } from './icons.js';
import * as show from './values.js';
import { flashBanner,type Flash } from './flash.js';
import { sourceText } from './knowledge-insights.js';
/** Jury fix D4 (AGENT-20) — what waits for the owner, counted where Today counts it (`readAttention`). */
export type OverviewWaiting = { readonly approvals: number; readonly handoffs: number };
export function renderAssistantOverview(e:EmployeeProfile,locale:Locale,viewer:Viewer,flash:Flash|null,context?:HerContext,waiting?:OverviewWaiting):string {
 const name=assistantName(locale),text=(key:MessageKey)=>esc(t(locale,key,{name}));
 const now=aloneNow({capabilities:e.capabilities,released:autonomyReleased(),named:e.assistantNamed,...(e.earned===undefined?{}:{earned:e.earned}),...(e.ramp?{rung:e.ramp.rung}:{}),stopped:e.stopped===true,silenced:e.silenced===true});
 const reasons:Record<string,MessageKey>={silenced:'today.silenced.title',stopped:'today.stopped.title',release:'her.handles.held.why.release',name:'her.handles.held.why.name',ramp:'her.handles.held.why.ramp'};
 // D4 — "nothing waiting" only when nothing waits: replies for the owner's OK and hand-offs count, not only spot checks.
 const work=([['/app/inbox?filter=pending','buyers.group.needsYou',needsYouCount()??0],['/app/inbox?filter=pending','ops.card.approvals',waiting?.approvals??0],['/app/inbox?filter=pending','ops.card.waiting',waiting?.handoffs??0],['/app/assistant/review','assistantArea.checks',e.spotChecks.length]] as [string,MessageKey,number][]).filter(([,,n])=>n>0);
 // Jury fix E15: the mark says the state; the words beside it say only what the mark does not — why replies wait while
 // they are set to go alone, or which go alone. Stopped, and "every reply waits", are the mark's own words.
 const sending=sendingStateOf(now);
 const status=now.hold==='stopped'||now.hold==='silenced'?'':now.hold?text(reasons[now.hold]!):sending==='waits'?'':esc(aloneInForce(e,locale));
 // The text audit (2026-11-26): the mode is labelled and its settings are a button; the doors the sidebar already lists are gone;
 // the facts are one line with its act; Stop lives on Going live, one press from here, never drawn twice.
 // Jury fix E3: the way to Stop is the overview's second line, where the Assistant tab of the phone bar lands: the
 // control itself is Go live's (one control, rule 13); this door reaches it in one more tap.
 const stopDoor=viewer.isOwner&&e.answering&&!e.stopped?`<a class="aa-go stop-here" href="/app/assistant/go-live#stop">${text('assistant.stop.action.stop')}${GO}</a>`:'';
 return `<div class="aa-overview"><h1 class="page"><bdi>${esc(name)}</bdi></h1>${flashBanner(flash)}<div class="aa-status"><p>${sendingMark(sending,locale)}${status?` ${status}`:''}</p><a class="aa-go" href="/app/assistant/permissions">${text('assistantArea.settings')}${GO}</a>${stopDoor}</div><section class="aa-work"><h2>${text('assistantArea.work')}</h2>${work.length?`<ul class="aa-doors">${work.map(([href,key,n])=>`<li><a href="${href}"><span>${text(key)}</span><span class="pill warn">${esc(show.isolate(locale,String(n)))}</span></a></li>`).join('')}</ul>`:`<p>${text(waiting?'assistantArea.nothing':'assistantArea.none')}</p>`}</section>${context?.gaps.length?`<section><h2>${text('assistantArea.recentQuestions')}</h2>${context.gaps.map(g=>`<blockquote>${sourceText(locale,g.question)}</blockquote><p><a href="/app/assistant/knowledge?view=needs-answer&amp;teach=${encodeURIComponent(g.question)}#teach">${text('assistantArea.teach')}</a></p>`).join('')}</section>`:''}<p class="aa-facts"><span>${esc(tn(locale,'knowledge.product.facts',e.knows))}</span><a class="aa-go" href="/app/assistant/knowledge?view=facts&amp;open=teach#teach">${text('assistantArea.teach')}${GO}</a><a class="aa-go" href="/app/results#assistant">${text('assistantArea.results')}${GO}</a>${/* Jury fix E13: the reply checks fold here; with none waiting, their page is still one tap away. */''}${e.spotChecks.length?'':`<a class="aa-go" href="/app/assistant/review">${text('assistantArea.review')}${GO}</a>`}</p></div>`;
}
