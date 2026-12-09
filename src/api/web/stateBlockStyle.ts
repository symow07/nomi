/** UI Block 9 (F47): a page's state, its heading, its reason and its one next step (stateBlock.ts). Each kind carries
 * a mark of its own shape beside the heading, so the kinds differ by more than colour.
 * The alignment audit (N2, 2026-12-09): one look for every empty page, the Inbox's: a white card with a hairline, the
 * full width of the page, and the mark a drawn icon in a soft tile above the heading (the old ring read as a radio
 * button). Still aligned like the page around it (m49). */
import { iconImage, type IconId } from './icons.js';

const MARK: Readonly<Record<string, IconId>> = { empty: 'kinds', nomatch: 'search', loading: 'history', error: 'nope', forbidden: 'account', unavailable: 'stop' };
const mark = (k: string): string => `background-image:${iconImage(MARK[k]!, 20, 1.5)};`;

/** The tile the mark sits in, shared with the Inbox's own empty list (.il-empty). */
export const EMPTY_TILE = 'content:"";flex:none;inline-size:40px;block-size:40px;border-radius:var(--radius-control);background:var(--color-sand) center / 20px 20px no-repeat;';

export const STATE_CSS = `.state{display:grid;gap:var(--space-8);justify-items:start;margin-block:var(--space-16);padding:var(--space-32) var(--space-24);
  background:var(--color-surface);border:1px solid var(--color-border);border-radius:var(--radius-card);max-inline-size:var(--measure-form);}
.state-h{display:flex;flex-direction:column;align-items:flex-start;gap:var(--space-12);margin:0;font-size:var(--font-size-title);font-weight:600;line-height:var(--line-height-tight);color:var(--color-ink);}
.state-h::before{${EMPTY_TILE}}
.state[data-state="empty"] .state-h::before{${mark('empty')}}
.state[data-state="nomatch"] .state-h::before{${mark('nomatch')}}
.state[data-state="loading"] .state-h::before{${mark('loading')}}
.state[data-state="error"] .state-h::before{${mark('error')}background-color:var(--color-warn-wash);}
.state[data-state="forbidden"] .state-h::before{${mark('forbidden')}}
.state[data-state="unavailable"] .state-h::before{${mark('unavailable')}}
.state-p{margin:0;color:var(--color-ink-secondary);max-inline-size:60ch;overflow-wrap:anywhere;}
.state-next{margin:var(--space-4) 0 0;}
.state-next a,.state-next button{min-block-size:44px;display:inline-flex;align-items:center;}
@media(max-width:600px){.state{padding:var(--space-24) var(--space-16);}}
`;
