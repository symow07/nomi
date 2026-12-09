import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { renderInsights, MAX_INSIGHTS, type InsightsData, type Insight } from '../../src/api/web/insights.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { esc } from '../../src/api/web/layout.js';
import { withoutIsolates } from './isolates.js';

const insight = (key: Insight['key'], over: Partial<Insight> = {}): Insight => ({
  key, params: { count: 2 }, action: { kind: 'review_drafts', href: '/app/inbox' }, ...over,
} as Insight);

describe('G19 · the ceiling she set is said before it stops her', () => {

  it('Today reads that verdict rather than re-deciding it', async () => {
    const src = await readFile(new URL('../../src/api/web/operations.ts', import.meta.url), 'utf8');
    // G3 — through the one reader, which asks core: the hold and the send gate read the same.
    expect(src).toContain("import { allowanceOf, allowanceRenewsAt, type Allowance } from '../../db/allowance.js';");
    expect(await readFile(new URL('../../src/db/allowance.ts', import.meta.url), 'utf8')).toContain('verdict: checkBudget(usage, budget)');
    // No second threshold: the only percentages here come from core.
    expect(src).not.toMatch(/pctUsed\s*[><]=?\s*\d/);
  });
});

describe('G19 · the month never loses its place to a busy month', () => {
  const three = [insight('insight.draftsWaiting'), insight('insight.quotedNoReply'), insight('insight.productsNoPrice')];
  const month = insight('insight.monthChange.inquiries.up', {
    params: { from: 12, to: 30 }, action: { kind: 'seeBuyers', href: '/app/inbox?filter=all' },
  });

  it('three things to do AND the month change are all shown', () => {
    const data: InsightsData = { insights: three, monthChange: month };
    const html = withoutIsolates(renderInsights(data, 'en'));
    expect(three.length).toBe(MAX_INSIGHTS);
    expect(html).toContain('/app/inbox?filter=all')   // A — every buyer, on the one list;
    expect(html).toContain(esc(t('en', 'insight.action.seeBuyers')));
    // and the three it was competing with are all still there
    for (const i of three) expect(html).toContain(esc(t('en', `insight.action.${i.action.kind}`)));
  });

  it('the cap still applies to the things to DO', async () => {
    const src = await readFile(new URL('../../src/api/web/insights.ts', import.meta.url), 'utf8');
    expect(src).toContain('out.slice(0, MAX_INSIGHTS)');
    // the month change is returned beside them, never pushed into them
    expect(src).not.toMatch(/out\.push\(\{[^}]*monthChange/);
    expect(src).toContain('monthChange');
  });

  it('and with nothing to do at all, the month change alone still renders', () => {
    const html = withoutIsolates(renderInsights({ insights: [], monthChange: month }, 'en'));
    expect(html).toContain(esc(t('en', 'insight.action.seeBuyers')));
    expect(withoutIsolates(renderInsights({ insights: [], monthChange: null }, 'en'))).toBe('');
  });
});
