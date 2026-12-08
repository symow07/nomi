/**
 * The authorization walk, part 1 of 4: the reach check, A's forms crawled, then the passes `forms,replay,multipart`.
 *
 * A pull request's CI runs the four parts at once, each on its own database, in place of the whole walk (one 36-minute
 * file); every pass runs in one of them (tests/parity/integration-shards.test.ts holds that). The whole walk, every pass
 * in order on one database, runs nightly and in every run without shards (tools/lib/shards.mjs, `WALK_PARTS`).
 */
process.env['AUTHZ_WALK_ONLY'] = 'forms,replay,multipart';
await import('./authz-walk.test.js');
export {};
