import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { backupFreshness, BACKUP_MAX_AGE_HOURS } from '../../src/core/ops/backups.js';
import { renderOwnerAlert } from '../../src/pipeline/notify.js';
import { t, messages } from '../../src/core/owner/i18n/messages.js';
import { formatDate } from '../../src/core/owner/i18n/format.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { QUEUES } from '../../src/queue/boss.js';

/**
 * The scheduled backup, and the owner being told when it stops.
 *
 * The backup itself runs as a Railway cron service (backup/run.sh); this file
 * holds the parts that live in this build — the staleness rule, the alert's
 * words, the daily check's wiring — and the SHAPE of the job script: the
 * order of its steps is what makes an uploaded backup one that restores.
 */

const read = (rel: string) => readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8');
const H = 3_600_000;

describe('when is a backup stale', () => {
  const now = new Date('2026-09-24T06:30:00Z');
  it('a run within 36 hours is fresh, older is stale, none ever is stale with no age', () => {
    expect(BACKUP_MAX_AGE_HOURS).toBe(36);
    expect(backupFreshness(new Date(now.getTime() - 3 * H), now)).toEqual({ stale: false, hoursSince: 3 });
    expect(backupFreshness(new Date(now.getTime() - 35 * H), now).stale).toBe(false);
    expect(backupFreshness(new Date(now.getTime() - 37 * H), now)).toEqual({ stale: true, hoursSince: 37 });
    expect(backupFreshness(null, now)).toEqual({ stale: true, hoursSince: null });
  });
});

describe('the alert, in the owner’s words', () => {
  it('says since when, or that there has never been one, in every language', () => {
    const when = new Date('2026-09-20T03:00:00Z');
    for (const l of LOCALES) {
      const dated = renderOwnerAlert(l, 'backup_stale', null, { lastBackupAt: when });
      expect(dated, l).toContain(formatDate(l, when, 'Asia/Shanghai'));
      expect(dated, l).toBe(t(l, 'notify.backup_stale', { when: formatDate(l, when, 'Asia/Shanghai') }));
      expect(renderOwnerAlert(l, 'backup_stale', null, { lastBackupAt: null }), l).toBe(t(l, 'notify.backup_stale.never'));
      expect(messages[l]['notify.backup_stale.subject'].length, l).toBeGreaterThan(0);
    }
  });

  it('carries no technical vocabulary, and no pronoun for anyone', () => {
    for (const l of LOCALES) {
      for (const key of ['notify.backup_stale', 'notify.backup_stale.never', 'notify.backup_stale.subject'] as const) {
        const s = messages[l][key].toLowerCase();
        for (const w of ['server', 'database', 'cron', 'job', 'railway', 'bucket', 's3', 'api']) {
          expect(new RegExp(`\\b${w}\\b`).test(s), `${l}/${key}: ${w}`).toBe(false);
        }
        expect(s).not.toMatch(/\b(she|her|he|his)\b/);
      }
    }
  });
});

describe('the daily check is wired, and the alert can leave by e-mail', () => {
  const main = read('src/main.ts');
  it('schedules the backups queue after the job’s hour and hands the notify worker the installation’s sender', () => {
    expect(QUEUES.backups).toBe('ops.backups');
    expect(main).toMatch(/boss\.schedule\(QUEUES\.backups, '30 6 \* \* \*'/);
    // MAIL — owner alerts by the capped sender; the operator's (the backup alert among them) by the installation's own.
    // Phase 8 of the warmth run — and whether Meta approved Nomi, which only the two interruptions read.
    // 0217 — one composition for the queue's worker and the hourly retry (`notifyDeps`).
    expect(main).toContain('db, adapter: adapter ?? noNumberForAlerts, mail: alertMail, operatorMail: operatorMail,');
    // Jury fix C0 — the operator's mailbox first, then the dedicated sender when that mailbox cannot send.
    expect(main).toContain('operatorAlertMail(systemMail, dedicatedConfig && dedicatedMail && alertMail');
    expect(main).toContain("publicBaseUrl: cfg.PUBLIC_BASE_URL ?? null, push: pushOut, whatsappApproved: metaReviewFrom(process.env).state === 'approved',");
    expect(main).toContain('await deliverOwnerAlert(notifyDeps(), job.data);');
    expect(main).toMatch(/kind: 'backup_stale'/);
  });
});

describe('backup/run.sh — the order of steps is the guarantee', () => {
  const run = read('backup/run.sh');
  const at = (s: string) => { const i = run.indexOf(s); expect(i, `missing: ${s}`).toBeGreaterThan(-1); return i; };

  it('dumps, drills with the laptop’s own script, encrypts, uploads, prunes, records, pings — in that order', () => {
    const dump = at('pg_dump" -Fc');
    const drill = at('bash /app/verify-restore.sh "$STAGE"');
    const encrypt = at('age -r "$AGE_RECIPIENT"');
    const upload = at('rclone copy "$ENC"');
    const pruneDaily = at('prune_bucket daily "BK:$BUCKET/daily/"');
    const pruneManual = at('prune_bucket manual "BK:$BUCKET/"');
    const record = at('insert into backup_runs');
    const ping = run.lastIndexOf('ping ""');
    const order = [dump, drill, encrypt, upload, pruneDaily, pruneManual, record, ping];
    expect(order).toEqual(order.slice().sort((a, b) => a - b));
    expect(run).toContain('NOT uploaded');                      // a failed drill stops the run
    expect(run).toMatch(/set -uo pipefail/);
  });

  it('deletes from the bucket only through the retention rule — dailies at 60 days, manual pairs at 180', () => {
    // backup/retention.sh names every pair it prunes and never touches a name
    // it cannot date; a raw delete here would bypass all of it.
    // (tests/parity/backup-retention.test.ts runs the rule itself.)
    expect(run).not.toMatch(/rclone (delete|purge|deletefile)\b/);
    expect(run).toContain('"$BACKUP_KEEP_DAILY_DAYS"');
    expect(run).toContain('"$BACKUP_KEEP_MANUAL_DAYS"');
  });

  it('connects through the environment only — no URL is built anywhere', () => {
    expect(run).not.toMatch(/postgres(ql)?:\/\//);
    expect(run).not.toMatch(/\s-d\s+"?\$/);
    expect(run).toMatch(/: "\$\{PGHOST:\?\}"/);
  });

  it('the image matches the server’s major, carries pgvector, and does not run as root', () => {
    const df = read('backup/Dockerfile');
    expect(df).toMatch(/^FROM postgres:18-/m);
    expect(df).toContain('postgresql-18-pgvector');
    expect(df).toContain('COPY tools/verify-restore.sh /app/verify-restore.sh');
    expect(df).toContain('COPY backup/retention.sh /app/retention.sh');      // run.sh sources it from beside itself
    expect(run).toContain('. "$(dirname "$0")/retention.sh"');
    expect(df).toMatch(/^USER postgres/m);
  });

  it('verify-restore.sh no longer pins the table count at 40', () => {
    const v = read('tools/verify-restore.sh');
    expect(v).not.toContain('"40"');
    expect(v).toContain('"$VIOL_OFF" = "0" ] && [ "$VIOL_NOPOL" = "0" ]');
  });

  it('a table with row security and no policy fails the drill only if the runtime role can reach it', () => {
    // 2026-09-29 — login_setups (0078) is deny-all by design and carries a
    // business_id; counting every business_id table without a policy failed
    // the drill on every backup taken after 0078. Reachability decides now.
    const v = read('tools/verify-restore.sh');
    expect(v).toContain(`has_table_privilege('$RUNTIME_ROLE', c.oid, 'SELECT,INSERT,UPDATE,DELETE') as reachable`);
    expect(v).toContain('count(*) filter (where bid and rls and pol=0 and reachable)');
    expect(v).toContain(`and not has_table_privilege('$RUNTIME_ROLE', c.oid, 'SELECT,INSERT,UPDATE,DELETE')")"`);
  });
});
