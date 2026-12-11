import { describe, it, expect, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';

/**
 * THE SPLIT (2026-12-11) — a web process queues a job and never takes it; the worker process takes it. Two pg-boss
 * instances on one database, as two Railway services would be.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

d('web and worker processes (requires DATABASE_URL)', () => {
  const started: { stop: (o?: object) => Promise<void> }[] = [];
  afterAll(async () => { for (const b of started) await b.stop({ graceful: false, wait: false }).catch(() => {}); });
  // (each run's queue is left empty: its one job was taken)

  it('the web process registers no worker; the worker process takes what the web process queued', async () => {
    const { startBoss } = await import('../../src/queue/boss.js');
    const QUEUE = `process-role-${randomUUID().slice(0, 8)}`;   // its own queue: no other test's worker takes it
    const web = await startBoss(DATABASE_URL!, 'web');
    started.push(web);
    const seenByWeb: unknown[] = [];
    await web.createQueue(QUEUE);
    const id = await web.work(QUEUE, async (jobs: unknown[]) => { seenByWeb.push(...jobs); });
    expect(id).toBe('');
    const marker = randomUUID();
    const queued = await web.send(QUEUE, { marker });
    expect(queued).toBeTruthy();

    const worker = await startBoss(DATABASE_URL!, 'worker');
    started.push(worker);
    const taken = new Promise<string>((resolve) => {
      void worker.work<{ marker?: string }>(QUEUE, { pollingIntervalSeconds: 0.5 }, async ([job]) => {
        if (job?.data.marker === marker) resolve(job.id);
      });
    });
    expect(await Promise.race([taken, new Promise((r) => setTimeout(() => r('timeout'), 20_000))])).toBe(queued);
    expect(seenByWeb).toEqual([]);
  }, 40_000);
});
