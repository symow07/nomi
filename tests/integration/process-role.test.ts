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

  it('a job on a quiet queue wakes the worker at once (NOTIFY), though it polls only every 30 s', async () => {
    const { startBoss, QUIET_QUEUE, QUEUES } = await import('../../src/queue/boss.js');
    const QUEUE = `process-quiet-${randomUUID().slice(0, 8)}`;
    const worker = await startBoss(DATABASE_URL!, 'worker');
    started.push(worker);
    const web = await startBoss(DATABASE_URL!, 'web');
    started.push(web);
    // The worker brought every real queue up to date at its boot.
    const outbound = await worker.getQueue(QUEUES.outbound);
    expect(outbound?.notify).toBe(true);
    expect(outbound?.deleteAfterSeconds).toBe(QUIET_QUEUE.deleteAfterSeconds);
    // …but the customers' messages keep their staggered polls (fairness between workspaces).
    expect((await worker.getQueue(QUEUES.inbound))?.notify).toBe(false);

    await worker.createQueue(QUEUE, QUIET_QUEUE);
    const marker = randomUUID();
    let sentAt = 0;
    const taken = new Promise<number>((resolve) => {
      // Polling alone would find it only after up to 25 s: under 5 s means the notice woke it.
      void worker.work<{ marker?: string }>(QUEUE, { pollingIntervalSeconds: 25 }, async ([job]) => {
        if (job?.data.marker === marker) resolve(Date.now() - sentAt);
      });
    });
    await new Promise((r) => setTimeout(r, 3_000));   // the worker's first fetch has come back empty
    sentAt = Date.now();
    await web.send(QUEUE, { marker });
    const waited = await Promise.race([taken, new Promise<number>((r) => setTimeout(() => r(99_999), 20_000))]);
    expect(waited).toBeLessThan(5_000);
  }, 40_000);
});
