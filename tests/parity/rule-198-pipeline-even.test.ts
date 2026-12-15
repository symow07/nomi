/**
 * Rule 198 (the owner, 2026-12-15): on Today's sales pipeline every stage sits centred in its own lobe, and no label
 * ("Price given") spills past the outline, on a desktop or a phone.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { TODAY_FACE_CSS } from '../../src/api/web/todayFaceStyle.js';

const src = readFileSync('src/api/web/splitToday.ts', 'utf8');
const rule = (sel: string): string => {
  const at = TODAY_FACE_CSS.indexOf(`${sel} {`);
  expect(at, sel).toBeGreaterThan(-1);
  return TODAY_FACE_CSS.slice(at, TODAY_FACE_CSS.indexOf('}', at));
};

describe('rule 198 · the pipeline: every stage centred and even', () => {
  it('the lobes are fuller: taller, with short waists', () => {
    expect(src).toContain('const n = stages.length, W = 100, H = 96, cy = H / 2, R = 45, waist = 13, total = W * n;');
    expect(src).toContain('W * 0.36');
    expect(src).not.toContain('W * 0.3)');
  });

  it('the box matches the drawing, so the stages sit on the lobes', () => {
    expect(rule('.fc-pipe')).toContain('aspect-ratio:312 / 114');
    expect(rule('.fc-pipe')).toContain('container-type:inline-size');
    expect(rule('.fc-pipe.is-4')).toContain('aspect-ratio:412 / 114');
    expect(rule('.fc-stages')).toContain('inset:10.5% calc(100% * 6 / 312) 12.3%');
    expect(rule('.fc-pipe.is-4 .fc-stages')).toContain('inset-inline:calc(100% * 6 / 412)');
  });

  it('every stage shares the same three rows: figures level, labels level, amounts level', () => {
    expect(rule('.fc-stages')).toContain('grid-template-rows:auto auto auto; align-content:center;');
    expect(rule('.fc-stages li')).toContain('grid-row:1 / 4; grid-template-rows:subgrid; justify-items:center;');
    expect(rule('.fc-stages .sp-fig')).toContain('grid-row:1;');
    expect(rule('.fc-stages .sp-stage')).toContain('grid-row:2;');
    expect(rule('.fc-stages .sp-val')).toContain('grid-row:3;');
  });

  it('the words scale with the card, never past their tokens, and stay inside the lobe', () => {
    expect(rule('.fc-stages .sp-fig')).toContain('font-size:min(var(--font-size-hero), 8.7cqi)');
    expect(rule('.fc-stages .sp-stage')).toContain('font-size:min(var(--font-size-small), 4.1cqi)');
    expect(rule('.fc-stages .sp-val')).toContain('font-size:min(var(--font-size-caption), 4cqi)');
    // Four stages: the same drawing, each lobe a quarter of the card, so the words a little smaller.
    expect(rule('.fc-pipe.is-4 .sp-fig')).toContain('font-size:min(var(--font-size-hero), 6.6cqi)');
    expect(rule('.fc-pipe.is-4 .sp-stage')).toContain('font-size:min(var(--font-size-small), 3.1cqi)');
    expect(rule('.fc-pipe.is-4 .sp-val')).toContain('font-size:min(var(--font-size-caption), 3cqi)');
    expect(rule('.fc-stages .sp-stage')).toContain('max-inline-size:84%');
    // No phone rule fixes the figure's size again: the drawing scales the same on every width.
    expect(TODAY_FACE_CSS.match(/\.sp-fig \{ font-size:/g)?.length).toBe(1);
    expect(rule('.fc-stages .sp-stage')).toContain('text-wrap:balance');
  });
});
