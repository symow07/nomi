import { describe, it, expect } from 'vitest';
import { TODAY_FACE_CSS } from '../../src/api/web/todayFaceStyle.js';
import { LIVE_SCRIPT } from '../../src/api/web/liveScript.js';
import { POLISH_CSS } from '../../src/api/web/polishStyle.js';

/**
 * Today's deck (the owner, 2026-12-14): "they just slide next to each other, and it's just like one card … it's a
 * stack of cards". The cards lie in one place, one over the other; a change sends the front card off its side and the
 * one under it rises. And no word on a card is cut where it meets the card's edge.
 */
const css = TODAY_FACE_CSS;
const rule = (sel: string): string => {
  const at = css.indexOf(`\n${sel} {`);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
};

describe('the deck is a pile, not a strip', () => {
  it('every card lies in the one place; nothing scrolls or snaps sideways', () => {
    expect(rule('.fc-cards')).toContain('display:grid');
    expect(rule('.fc-cards')).not.toMatch(/overflow-x:auto|scroll-snap/);
    expect(rule('.fc-card')).toContain('grid-area:deck');
    expect(css).not.toMatch(/scroll-snap-align/);
  });

  it('only the front card is seen; one under it waits lower and smaller', () => {
    expect(rule('.fc-card')).toMatch(/visibility:hidden; opacity:0; transform:translateY\(var\(--space-24\)\) scale\(0\.94\)/);
    expect(rule('.fc-card[data-card="front"]')).toContain('visibility:visible; opacity:1; transform:none');
  });

  it('the card leaving goes off its side, over the rest, and the other way when going back — mirrored in Arabic', () => {
    expect(rule('.fc-card[data-card="going"], .fc-card[data-card="back"]')).toMatch(/z-index:3;.*translateX\(-72%\) rotate\(-6deg\)/);
    expect(rule('.fc-card[data-card="back"], [dir="rtl"] .fc-card[data-card="going"]')).toContain('translateX(72%) rotate(6deg)');
    expect(rule('[dir="rtl"] .fc-card[data-card="back"]')).toContain('translateX(-72%) rotate(-6deg)');
  });

  it('the script moves the pile by tab, arrow, swipe and a sideways scroll, and never scrolls a strip', () => {
    const deck = LIVE_SCRIPT.slice(LIVE_SCRIPT.indexOf('function faceDeck'), LIVE_SCRIPT.indexOf('function homeScreen'));
    expect(deck).toContain("c[i].setAttribute('data-card', 'front')");
    expect(deck).toContain("setAttribute('data-deck-live', '')");
    for (const way of ['onclick', 'ArrowRight', 'onpointerup', "'wheel'"]) expect(deck, way).toContain(way);
    expect(deck).not.toMatch(/scrollTo|scrollLeft/);
    // Only the chosen tab is in the Tab order from the start, and an arrow steps from the tab that has the focus.
    expect(deck).toContain('tabs[k].tabIndex = -1;');
    expect(deck).toContain('go(i + n, n < 0)');
  });

  it('without the script a tab still brings its card to the front', () => {
    expect(css).toContain('.fc-cards:not([data-deck-live]) > .fc-card:target { z-index:2; visibility:visible; opacity:1; transform:none; }');
  });
});

describe('no word cut at the card\'s edge', () => {
  it('the busiest label has its own room above the columns, so it never lies over the figures', () => {
    expect(rule('.fc-cols ol')).toContain('padding:calc(var(--space-32) + var(--space-8)) 0 0');
    expect(rule('.fc-cols ol')).toContain('content-box');
  });

  it('near either end the label opens inward, and the first and last ticks keep to the card', () => {
    expect(rule('.fc-cols li.is-peak:nth-child(-n+3) .fc-peak')).toContain('inset-inline-start:0');
    expect(rule('.fc-cols li.is-peak:nth-last-child(-n+3) .fc-peak')).toContain('inset-inline-end:0');
    expect(rule('.fc-cticks span:first-child')).toContain('flex-start');
    expect(rule('.fc-cticks span:last-child')).toContain('flex-end');
  });

  it('on a phone the hours are named every six, so no two run into each other', () => {
    expect(css).toContain('.fc-cticks:has(> :nth-child(24):last-child) > :nth-child(6n+4) { visibility:hidden; }');
  });
});

describe('the trackpad (the owner, 2026-12-14: "one slide means it goes to the next one"; "swipe … to go back or go forward")', () => {
  const deck = LIVE_SCRIPT.slice(LIVE_SCRIPT.indexOf('function faceDeck'), LIVE_SCRIPT.indexOf('function homeScreen'));

  it('one swipe moves one card: after a move the glide is swallowed until a quiet moment', () => {
    expect(deck).toContain('if (w !== null && Math.abs(w += e.deltaX) > 60) { by(n); w = null; }');
    expect(deck).toContain('clearTimeout(rest); rest = setTimeout(function () { w = 0; }, 200);');
  });

  it('past either end of the deck a sideways swipe is left to the browser', () => {
    expect(deck).toContain('|| !c[at + n] && w == 0) return;');
  });

  it('no page stops a sideways swipe from being the browser\'s back and forward', () => {
    expect(POLISH_CSS).not.toMatch(/overscroll-behavior:(none|contain)/);
    expect(POLISH_CSS).toContain('html:has(> body.owner-shell) { background-color:var(--color-paper); overscroll-behavior-y:none; }');
  });
});

describe('the leaving card keeps its round corners', () => {
  it('nothing at the deck\'s own edge cuts it; on Today the window lets it pass and the screen ends it', () => {
    expect(rule('.fc-stack')).not.toContain('overflow');
    expect(css).toContain('.owner-shell .layout > .content:has(.fc-band) { overflow:visible; }');
    expect(css).toContain('body.owner-shell:has(.fc-band) { overflow-x:clip; }');
  });
});
