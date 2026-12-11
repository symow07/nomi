import { describe, it, expect } from 'vitest';
import { processRoleFrom, takesJobs } from '../../src/queue/boss.js';

/** THE SPLIT (2026-12-11) — NOMI_ROLE: pages only, jobs only, or both (src/queue/boss.ts). */
describe('the process role', () => {
  it('is all when unset, and read as written otherwise', () => {
    expect(processRoleFrom({})).toBe('all');
    expect(processRoleFrom({ NOMI_ROLE: ' ' })).toBe('all');
    expect(processRoleFrom({ NOMI_ROLE: 'web' })).toBe('web');
    expect(processRoleFrom({ NOMI_ROLE: 'Worker' })).toBe('worker');
  });
  it('refuses a role it does not know, rather than start a process that quietly takes no jobs', () => {
    expect(() => processRoleFrom({ NOMI_ROLE: 'webb' })).toThrow(/NOMI_ROLE/);
  });
  it('only a web process takes no jobs', () => {
    expect([takesJobs('all'), takesJobs('worker'), takesJobs('web')]).toEqual([true, true, false]);
  });
});

describe('THE RUSH · how many customers one worker process answers at once', () => {
  it('follows the pool when unset, takes a setting, and never runs away', async () => {
    const { inboundWorkers } = await import('../../src/queue/boss.js');
    expect(inboundWorkers({})).toBe(8);                                        // default pool of 10, less two
    expect(inboundWorkers({ DATABASE_POOL_MAX: '4' })).toBe(3);               // never below the old three
    expect(inboundWorkers({ DATABASE_POOL_MAX: '40' })).toBe(8);
    expect(inboundWorkers({ INBOUND_WORKERS: '12' })).toBe(12);
    expect(inboundWorkers({ INBOUND_WORKERS: '500' })).toBe(24);
    expect(inboundWorkers({ INBOUND_WORKERS: 'many' })).toBe(8);
  });
});
