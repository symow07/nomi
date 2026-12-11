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

  it('a timed queue is fetched every 30 s, a sent-to queue every 2 s; finished jobs are kept two days', async () => {
    const { startBoss, QUEUES, QUIET_QUEUES, QUIET_POLL_SECONDS, FINISHED_KEPT } = await import('../../src/queue/boss.js');
    const worker = await startBoss(DATABASE_URL!, 'worker');
    started.push(worker);
    // The worker brought every real queue up to date at its boot.
    expect((await worker.getQueue(QUEUES.outbound))?.deleteAfterSeconds).toBe(FINISHED_KEPT.deleteAfterSeconds);

    // A job on each, sent after both workers' first fetch came back empty: the sent-to queue takes it within one 2 s
    // interval; the timed one does not look again for 30 s.
    const quiet = QUEUES.contactImportExpiry;
    expect(QUIET_QUEUES).toContain(quiet);
    expect(QUIET_POLL_SECONDS).toBe(30);
    const loud = `process-loud-${randomUUID().slice(0, 8)}`;
    await worker.createQueue(loud);
    const marker = randomUUID();
    const seen: string[] = [];
    const take = (where: string) => async (jobs: { data: { marker?: string } }[]) => {
      for (const j of jobs) if (j.data?.marker === marker) seen.push(where);
    };
    const quietId = await worker.work(quiet, take('quiet'));
    await worker.work(loud, take('loud'));
    await new Promise((r) => setTimeout(r, 2_500));
    await worker.send(quiet, { marker });
    await worker.send(loud, { marker });
    await new Promise((r) => setTimeout(r, 6_000));
    expect(seen).toEqual(['loud']);
    await worker.offWork(quiet, { id: quietId }).catch(() => {});
    // Nothing a test or the app sends to by hand is quiet: those must be taken at once.
    for (const sentTo of [QUEUES.inbound, QUEUES.outbound, QUEUES.notify, QUEUES.echo, QUEUES.faces, QUEUES.sequences,
      QUEUES.igCommentSweep, QUEUES.stripePayments, QUEUES.caseChecks, QUEUES.teamGroups]) {
      expect(QUIET_QUEUES).not.toContain(sentTo);
    }
  }, 40_000);
});
