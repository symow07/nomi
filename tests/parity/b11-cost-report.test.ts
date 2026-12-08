import { describe, it, expect } from 'vitest';
import { buildCostReport, monthStart, CALL_KINDS } from '../../src/core/owner/costReport.js';
import { metered, asKind, noteCall, takeNotes } from '../../src/llm/meter.js';
import { renderCostsPage } from '../../src/api/web/costReport.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { readFileSync } from 'node:fs';

/**
 * Jury fix B11 (0262) — what a customer costs: the meter notes each paid call by kind and engine, the report prices
 * the split calls from the one price table, never guesses a price, and counts what was not split.
 */
describe('B11 · the meter', () => {
  it('notes calls in the scope of the work, sums them by kind and engine, and gives each once', async () => {
    await metered(async () => {
      noteCall('analyser', 'gpt-6-luna', { inputTokens: 100, outputTokens: 10, cachedInputTokens: 40 });
      noteCall('analyser', 'gpt-6-luna', { inputTokens: 50, outputTokens: 5 });
      await asKind('replay', async () => { noteCall('writer', 'gpt-6-luna', { inputTokens: 7, outputTokens: 3 }); });
      const notes = takeNotes();
      expect(notes).toEqual([
        { kind: 'analyser', model: 'gpt-6-luna', calls: 2, inputTokens: 150, cachedInputTokens: 40, outputTokens: 15 },
        { kind: 'replay', model: 'gpt-6-luna', calls: 1, inputTokens: 7, cachedInputTokens: 0, outputTokens: 3 },
      ]);
      expect(takeNotes()).toEqual([]);
    });
  });
  it('outside any work, nothing is noted (the ledger still counts it, as "not split")', () => {
    noteCall('writer', 'gpt-6-luna', { inputTokens: 1, outputTokens: 1 });
    expect(takeNotes()).toEqual([]);
  });
  it('two pieces of work never share notes', async () => {
    const a = metered(async () => { noteCall('writer', 'x', { inputTokens: 1, outputTokens: 1 }); await new Promise((r) => setTimeout(r, 5)); return takeNotes(); });
    const b = metered(async () => { noteCall('copilot', 'y', { inputTokens: 1, outputTokens: 1 }); return takeNotes(); });
    expect((await a).map((n) => n.kind)).toEqual(['writer']);
    expect((await b).map((n) => n.kind)).toEqual(['copilot']);
  });
  it('an engine name that does not fit the table is noted as "unknown"', async () => {
    await metered(async () => {
      noteCall('other', 'a name with spaces', { inputTokens: 1, outputTokens: 1 });
      expect(takeNotes()[0]!.model).toBe('unknown');
    });
  });
  it('the kinds are the ones the latest check allows (0262, then 0268 with "search")', () => {
    const sql = readFileSync('migrations/0268_meaning_search.sql', 'utf8');
    const check = /add constraint usage_calls_kind_check check \(kind in \(([^)]*)\)\)/.exec(sql)?.[1] ?? '';
    const allowed = [...check.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
    expect(allowed).toEqual([...CALL_KINDS].sort());
  });
});

describe('B11 · the report', () => {
  const calls = [
    { businessId: 'a', kind: 'writer', model: 'gpt-6-luna', calls: 10, inputTokens: 1_000_000, cachedInputTokens: 0, outputTokens: 200_000 },
    { businessId: 'a', kind: 'analyser', model: 'gpt-6-luna', calls: 10, inputTokens: 2_000_000, cachedInputTokens: 1_000_000, outputTokens: 0 },
    { businessId: 'b', kind: 'copilot', model: 'mystery-1', calls: 3, inputTokens: 10, cachedInputTokens: 0, outputTokens: 10 },
  ];
  const spaces = [
    { businessId: 'a', name: 'Rose & Co', practice: false, calls: 25, inputTokens: 0, outputTokens: 0, customersAnswered: 4 },
    { businessId: 'b', name: 'Rose & Co', practice: true, calls: 3, inputTokens: 0, outputTokens: 0, customersAnswered: 0 },
  ];
  const r = buildCostReport(calls, spaces);
  it('prices each split line from the table: input, cached input and output apart', () => {
    // writer: 1M × 0.1 + 0.2M × 0.5 = 0.2; analyser: 1M × 0.1 + 1M × 0.01 = 0.11.
    const writer = r.lines.find((l) => l.kind === 'writer')!;
    const analyser = r.lines.find((l) => l.kind === 'analyser')!;
    expect(writer.cost?.amount).toBe('0.2');
    expect(analyser.cost?.amount).toBe('0.11');
    expect(r.cost.amount).toBe('0.31');
  });
  it('a customer costs the priced total over every customer answered', () => {
    expect(r.customersAnswered).toBe(4);
    expect(r.perCustomer?.amount).toBe('0.0775');
    expect(r.workspaces.find((w) => w.businessId === 'a')!.perCustomer?.amount).toBe('0.0775');
  });
  it('an engine with no price is counted, never priced; ledger calls nobody split are counted apart', () => {
    expect(r.lines.find((l) => l.kind === 'copilot')!.cost).toBeNull();
    expect(r.unpriced).toBe(3);
    expect(r.notSplit).toBe(5);
    expect(r.pricesAsOf).toEqual([{ model: 'gpt-6-luna', asOf: '2026-11-04' }]);
  });
  it('the month is a UTC month; anything else is refused', () => {
    expect(monthStart(null, new Date('2026-12-07T23:59:00Z'))).toBe('2026-12-01');
    expect(monthStart('2026-11', new Date())).toBe('2026-11-01');
    expect(monthStart('2026-13', new Date())).toBeNull();
    expect(monthStart("2026-11'--", new Date())).toBeNull();
  });
  it('the page says it in every language, names only the viewer\'s own workspace, and offers no next month past this one', () => {
    for (const l of LOCALES) {
      const html = renderCostsPage(l, '2026-12-01', r, new Date('2026-12-07T12:00:00Z'), 'a');
      expect(html).toContain('Rose &amp; Co');
      expect(html.split('Rose &amp; Co').length, 'another workspace is never named').toBe(2);
      expect(html).toContain('gpt-6-luna');
      expect(html).toContain('?month=2026-11');
      expect(html).not.toContain('?month=2027-01');
      expect(html).not.toMatch(/b11\./);
    }
  });
  it('an empty month says so', () => {
    const html = renderCostsPage('en', '2026-12-01', buildCostReport([], []), new Date('2026-12-07T12:00:00Z'), 'a');
    expect(html).toContain('No paid calls in this month.');
  });
});
