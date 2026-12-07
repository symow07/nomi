import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { TAUGHT_PAIRS } from '../fixtures/taught-answer-pairs.js';
import { FAQ_ANSWER_MIN_RELEVANCE } from '../../src/pipeline/turn.js';

/**
 * B3 (jury fix, AGENT-11) — the word-for-word threshold, measured with Postgres's own pg_trgm, the formula
 * `retrieve_knowledge` ranks by (0018). At the threshold, no taught answer goes word for word to a question it does
 * not answer; at the old 0.30, three did.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

d('B3 · the taught-answer threshold, measured (requires DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let scored: { verbatim: boolean; question: string; relevance: number }[] = [];

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    scored = [];
    for (const p of TAUGHT_PAIRS) {
      const r = await sql<{ r: number }>`select greatest(similarity(lower(${p.label}), lower(${p.question})),
        similarity(lower(${p.content}), lower(${p.question})))::real as r`.execute(db);
      scored.push({ verbatim: p.verbatim, question: p.question, relevance: Number(r.rows[0]!.r) });
    }
  });
  afterAll(async () => { await db?.destroy(); });

  const wrongAt = (t: number) => scored.filter((s) => !s.verbatim && s.relevance >= t).map((s) => s.question);
  const rightAt = (t: number) => scored.filter((s) => s.verbatim && s.relevance >= t).length;

  it('at the threshold, no wrong answer goes word for word', () => {
    expect(FAQ_ANSWER_MIN_RELEVANCE).toBeGreaterThan(0.3);
    expect(wrongAt(FAQ_ANSWER_MIN_RELEVANCE)).toEqual([]);
  });

  it('the old 0.30 sent wrong ones — the measurement can tell', () => {
    expect(wrongAt(0.3).length).toBeGreaterThan(0);
  });

  it('and right ones still go word for word', () => {
    expect(rightAt(FAQ_ANSWER_MIN_RELEVANCE)).toBeGreaterThanOrEqual(8);
  });
});
