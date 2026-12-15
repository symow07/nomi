/**
 * Rule 186 (the owner, 2026-12-14): text never touches the edge of the box drawn around it. Each pin is a place a
 * scan of every page at 1440 and 390 wide found words closer than 8 px to the side or 4 px to the top of their box.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f: string): string => readFileSync(`src/api/web/${f}`, 'utf8');
const lift = read('liftStyle.ts');
const layout = read('layout.ts');
const products = read('productsStyle.ts');
const team = read('teamSeatsStyle.ts');

describe('rule 186 · text has room inside its box', () => {
  it('the draft reply sits in its soft field with room on every side, never padding 0 against its fill', () => {
    const draft = lift.match(/\.draft-dock textarea \{[^}]*\}/)?.[0] ?? '';
    expect(draft).toContain('padding:var(--space-12) var(--space-16)');
    expect(draft).toContain('background:color-mix(in srgb, var(--color-ink) 5%, var(--color-surface))');
    expect(draft).not.toMatch(/padding:0[;\s}]/);
  });

  it("Today's setup card keeps its top padding when it is the page's first block", () => {
    expect(layout).toContain('.block.home-start, .block.home-start:first-of-type { background:var(--color-surface);');
    // The trim it beats still exists, for blocks that draw no box.
    expect(layout).toContain('.block:first-of-type { border-top:0; padding-top:var(--space-4); }');
  });

  it("the calendar's month keeps 8 px inside each day on a desk", () => {
    expect(layout).toContain('@media (min-width: 721px) { .mo th, .mo td { padding:var(--space-8); } }');
  });

  it("a product's names sit centred in their chips", () => {
    expect(products).toContain('.product-detail .chips>.chip{display:inline-flex;align-items:center;}');
  });

  it('the Team page\'s change line has room above and below, and reads as a tag when it wraps', () => {
    expect(team).toMatch(/\.ts-delta \{[^}]*padding:var\(--space-4\) var\(--space-8\); border-radius:var\(--radius-card\);/);
  });
});
