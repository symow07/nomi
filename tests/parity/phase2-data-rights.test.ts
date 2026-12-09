import { describe, it, expect } from 'vitest';
import { webAppSource } from '../web-app-source.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { messages, t, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { OWNER_ONLY, mayDo, OWNER_VIEW } from '../../src/core/conversation/people.js';
import { EXPORT_SUBJECTS, EXPORT_MAX_ROWS, isExportSubject, exportFileName, exportSubjectOf } from '../../src/api/web/dataExport.js';
import { renderDataRights } from '../../src/api/web/dataRights.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * Phase 2 — CC-12 (an owner cannot get their own data out) and CC-02
 * (`/data-deletion` promised an erasure nothing performs).
 */

const read = (rel: string) => readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8');
const staff = { id: 'p1', name: 'Xiao Chen', isOwner: false };
const owner = { id: 'owner', name: 'Owner', isOwner: true };

const VIEW = {
  businessName: 'Atlas Trading',
  requests: [],
};

describe('CC-12 · she can take her own data out', () => {
  it('nine subjects, and every one is offered on the page', () => {
    // Six are the RECORD; the last three are her WORK — the floors, terms and
    // teaching that are the switching cost, added by the Phase 2 follow-ups.
    expect([...EXPORT_SUBJECTS]).toEqual([
      'buyers', 'messages', 'products', 'orders', 'quotes', 'contacts',
      'price-rules', 'selling-terms', 'teaching',
    ]);
    // Jury fix S4: the outreach list's own file is offered where that area is on (one customers file otherwise).
    const html = renderDataRights({ ...VIEW, outreach: true }, 'en', null, OWNER_VIEW, 'Settings');
    // The positioning rewrite: customers.csv and prices-given.csv; the subjects
    // keep their names, and the old file names still download.
    expect(exportFileName('buyers')).toBe('customers');
    expect(exportFileName('quotes')).toBe('prices-given');
    expect(exportSubjectOf('customers')).toBe('buyers');
    expect(exportSubjectOf('buyers')).toBe('buyers');
    expect(exportSubjectOf('prices-given')).toBe('quotes');
    expect(exportSubjectOf('nothing')).toBeNull();
    for (const s of EXPORT_SUBJECTS) {
      expect(html, `${s} has no link`).toContain(`/app/settings/data/${exportFileName(s)}.csv`);
      expect(html).toContain(t('en', `data.export.subject.${s}` as MessageKey));
    }
  });

  it('only a subject this build knows is a subject', () => {
    expect(isExportSubject('buyers')).toBe(true);
    expect(isExportSubject('logins'), 'never a table somebody can name in a URL').toBe(false);
    expect(isExportSubject('../../etc/passwd')).toBe(false);
    expect(isExportSubject('')).toBe(false);
  });

  it('NOTHING SECRET IS NAMED BY ANY QUERY', () => {
    // Not "a policy stops them" — no query mentions them at all. This walks the
    // module rather than trusting the review that wrote it.
    const src = read('src/api/web/dataExport.ts');
    for (const secret of [
      'password_hash', 'code_hash', 'secret_ciphertext', 'refresh_token_ciphertext',
      'token_ciphertext', 'webhook_secret', 'api_token', 'secret_ref',
    ]) {
      expect(src, `the export names ${secret}`).not.toContain(secret);
    }
    // …and it never reads from the tables those live in.
    for (const table of [
      'channel_credentials', 'mail_accounts', 'meta_accounts', 'connector_credentials',
      'channel_sources', 'logins', 'people',
    ]) {
      expect(src, `the export reads ${table}`).not.toMatch(new RegExp(`from ${table}\\b`));
    }
  });

  it('every query is scoped by the tenant transaction, never a bare connection', () => {
    const src = read('src/api/web/dataExport.ts');
    // One entry point, and it opens the tenant transaction that RLS reads.
    expect(src).toMatch(/return withTenantTx\(db, bid\.value, \(tx\) => loader\(tx, bid\.value, locale\)\)/);
    // The definer functions used elsewhere for cross-tenant reads are not here.
    expect(src, 'a definer function would step around the policy this needs')
      .not.toMatch(/live_business_ids|resolve_tenant|inboxes_to_read/);
  });

  it('the file is an attachment, not a page, and is never cached', () => {
    const src = webAppSource();
    expect(src).toMatch(/content-disposition.*attachment; filename="\$\{csvFilename/);
    expect(src, 'a proxy holding a copy of her messages is the whole risk')
      .toMatch(/\.header\('cache-control', 'no-store'\)/);
  });

  it('the ceiling is said out loud rather than silently truncating', () => {
    const html = renderDataRights(VIEW, 'en', null, OWNER_VIEW, 'Settings');
    // Phase 9 (V1-500) — the figure written the language's way: "20,000".
    expect(html).toContain(t('en', 'data.export.limit', { n: '20,000' }));
    expect(EXPORT_MAX_ROWS).toBe(20000);
  });

  it('taking a copy is on the audit trail — the subject and the count, never a value', () => {
    const src = read('src/api/web/dataExport.ts');
    expect(src).toMatch(/'export_data'/);
    expect(src).toMatch(/JSON\.stringify\(\{ subject, rows \}\)/);
  });
});

describe('CC-02, 0126 · closing erases, at once, and the page says so', () => {
  it('the page says closing erases everything at once and signs everyone out; the installation\'s own workspace asks the team instead', () => {
    for (const locale of LOCALES) {
      const html = renderDataRights(VIEW, locale, null, OWNER_VIEW, 'x');
      expect(html).toContain(esc(t(locale, 'data.deletion.now')));
      expect(html).toContain('action="/app/settings/data/close"');
      expect(html).not.toContain('action="/app/settings/data/delete"');
      // The installation's own workspace (the access code's) is never closed from inside it.
      const own = renderDataRights({ ...VIEW, closable: false }, locale, null, OWNER_VIEW, 'x');
      expect(own).toContain(esc(t(locale, 'data.deletion.protected')));
      expect(own).toContain('action="/app/settings/data/delete"');
      expect(own).not.toContain('action="/app/settings/data/close"');
    }
    expect(messages.en['data.deletion.now']).toMatch(/at once/i);
    expect(messages.en['data.deletion.now']).toMatch(/everyone is signed out/i);
    expect(messages.en['data.deletion.lead']).toMatch(/for good/i);
  });

  it('she must type her own name — a checkbox is not a confirmation', () => {
    const html = renderDataRights(VIEW, 'en', null, OWNER_VIEW, 'x');
    expect(html).toContain(t('en', 'data.deletion.typeName', { name: 'Atlas Trading' }));
    expect(html).toMatch(/name="name" required/);
  });

  it('a request already waiting offers a way back, not a second request', () => {
    const asked = new Date(Date.UTC(2026, 8, 20, 9, 0, 0));
    const html = renderDataRights({
      businessName: 'Atlas Trading',
      requests: [{
        id: 'r1', scope: 'workspace', subjectNote: null, askedBy: 'owner',
        askedAt: asked, state: 'open', closedAt: null, closedNote: null,
      }],
    }, 'en', null, OWNER_VIEW, 'x');
    expect(html).toContain(t('en', 'data.deletion.withdraw'));
    expect(html).toContain('/app/settings/data/withdraw');
    expect(html, 'asking twice is one request, not two').not.toContain('/app/settings/data/delete');
  });

  it('staff are told whose decision it is, not shown a form that refuses them', () => {
    const html = renderDataRights(VIEW, 'en', null, staff, 'x');
    expect(html).toContain(t('en', 'data.deletion.ownerOnly'));
    expect(html).not.toContain('/app/settings/data/delete');
    // They still see the history — it is their workspace too.
    expect(html).toContain(t('en', 'data.export.title'));
  });

  it('the app role is never asked to delete anything — it calls the definer functions (0126)', () => {
    for (const rel of ['src/api/web/dataRights.ts', 'src/api/web/dataExport.ts', 'src/api/web/erasure.ts']) {
      expect(read(rel), `${rel} writes a delete`).not.toMatch(/\bdelete from\b/i);
    }
    // The migration keeps the grant exactly where every other table has it.
    const m = read('migrations/0064_deletion_requests.sql');
    expect(m).toContain('grant select, insert, update on deletion_requests to nomi_app;');
    expect(m).toContain('revoke delete, truncate on deletion_requests from nomi_app;');
  });

  it('the tool that DOES delete refuses three ways, and is not reachable from the app', () => {
    const tool = read('tools/erase-workspace.mjs');
    expect(tool, 'the app role cannot delete and must not be used').toContain('MIGRATE_DATABASE_URL');
    expect(tool).toMatch(/has no OPEN workspace deletion request/);
    expect(tool).toMatch(/--confirm does not match/);
    expect(tool).toMatch(/Dry run\. Nothing was deleted\./);
    // Nothing in src/ imports it, and no npm script runs it.
    expect(read('package.json')).not.toContain('erase-workspace');
  });

  it('the runbook exists and names the tool', () => {
    const doc = read('docs/operations/DATA-DELETION-RUNBOOK.md');
    expect(doc).toContain('tools/erase-workspace.mjs');
    expect(doc, 'offer the export before the thing that cannot be undone').toMatch(/export first/i);
  });
});

describe('who may do it', () => {
  it('it is one more entry on the owner-only LIST, not a new role', () => {
    expect([...OWNER_ONLY]).toContain('data_rights');
    expect(mayDo(owner, 'data_rights')).toBe(true);
    expect(mayDo(staff, 'data_rights')).toBe(false);
  });

  it('both the page and the file are gated, not only the form', () => {
    const src = webAppSource();
    expect(src).toMatch(/app\.get\('\/app\/settings\/business\/data', ownerPage\('data_rights'/);
    expect(src).toMatch(/app\.get\('\/app\/settings\/data\/:file'[\s\S]{0,200}ownerOnly\(req, reply, 'data_rights'/);
    expect(src).toMatch(/app\.post\('\/app\/settings\/data\/delete'[\s\S]{0,200}ownerOnly\(req, reply, 'data_rights'/);
    expect(src).toMatch(/app\.post\('\/app\/settings\/data\/withdraw'[\s\S]{0,200}ownerOnly\(req, reply, 'data_rights'/);
    // 0126 — the two erasures.
    expect(src).toMatch(/app\.post\('\/app\/settings\/data\/close'[\s\S]{0,200}ownerOnly\(req, reply, 'data_rights'/);
    expect(src).toMatch(/app\.post\('\/app\/conversations\/:conversationId\/deletion\/erase'[\s\S]{0,600}ownerOnly\(req, reply, 'data_rights'/);
  });

  it('it is reachable — Settings links to it', () => {
    // Rule 104: the Settings menu (sections.ts) lists it under Workspace, for the owner; the menu page draws that list.
    // The jury fixes (S1): under "Your plan".
    expect(read('src/api/web/sections.ts')).toMatch(/\{ label: 'settingsArea\.data', href: '\/app\/settings\/business\/data'/);
    expect(read('src/api/web/settingsArea.ts')).toContain('settingsMenu(locale,');
  });
});

describe('the sentences', () => {
  it('every one of them exists in all three languages', () => {
    const keys = Object.keys(messages.en).filter((k) => k.startsWith('data.'));
    expect(keys.length).toBeGreaterThan(25);
    for (const locale of LOCALES) {
      for (const k of keys) {
        expect(messages[locale][k as MessageKey], `${locale} is missing ${k}`).toBeTruthy();
      }
    }
  });

  it('the Chinese says it is at once, with none of the banned vocabulary', () => {
    const zh = messages.zh['data.deletion.now'];
    expect(zh).toContain('立即');
    for (const banned of ['自动', '系统', '模型']) {
      expect(zh, `the Chinese uses ${banned}`).not.toContain(banned);
    }
  });
});

describe('the follow-ups · her CONFIGURATION comes out too', () => {
  it('the three new subjects cover every table she configured', () => {
    const src = read('src/api/web/dataExport.ts');
    for (const table of [
      'pricing_policy', 'price_tiers', 'negotiation_rules', 'bundle_rules', 'substitution_rules',
      'trade_terms', 'sample_policy', 'factory_closures', 'owner_rates',
      'product_knowledge', 'forbidden_terms',
    ]) {
      expect(src, `her ${table} is not in any export`).toMatch(new RegExp(`from ${table}\\b`));
    }
  });

  it('and still nothing secret — the guard covers the new queries too', () => {
    const src = read('src/api/web/dataExport.ts');
    for (const table of [
      'channel_credentials', 'mail_accounts', 'meta_accounts', 'connector_credentials',
      'channel_sources', 'logins', 'people',
    ]) {
      expect(src, `the export reads ${table}`).not.toMatch(new RegExp(`from ${table}\\b`));
    }
  });

  it('the page leads with one download of everything; each file alone, configuration too, is folded under it', () => {
    // Jury fix S4 (2026-12-04): "Download everything" first, not a wall of nine links.
    const html = renderDataRights(VIEW, 'en', null, OWNER_VIEW, 'Settings');
    expect(html).toContain('href="/app/settings/data/everything.zip"');
    expect(html.indexOf('everything.zip')).toBeLessThan(html.indexOf(t('en', 'data.oneByOne')));
    expect(html).not.toContain('/app/settings/data/contacts.csv');
    for (const s of ['price-rules', 'selling-terms', 'teaching']) {
      expect(html, `${s} has no link`).toContain(`/app/settings/data/${s}.csv`);
    }
  });
});

describe('the follow-ups · a request reaches a person, and the page states a timeline', () => {
  it('a NEW request notifies the address the boot refuses to start without', () => {
    const src = webAppSource();
    expect(src).toMatch(/if \(r === 'asked' && deps\.systemMail && deps\.legalContact\)/);
    expect(src).toMatch(/to: deps\.legalContact/);
    // The note is the business's own words about why they are leaving. It is
    // in the row; it does not need to be in an e-mail as well.
    expect(src, 'the notice carries the note').not.toMatch(/text: `[^`]*\$\{note\}/);
  });

  it('a failed send loses neither the request nor the owner\'s confirmation', () => {
    const src = webAppSource();
    const block = /if \(r === 'asked' && deps\.systemMail[\s\S]*?\n    \}/.exec(src)?.[0] ?? '';
    expect(block, 'the row is written first, by askWorkspaceDeletion, and never instead').not.toBe('');
    expect(block).toMatch(/could not be sent/);
    // She is still told her request was made — a mail failure is ours.
    expect(src).toMatch(/\}\s*\n\s*return flashTo\(reply, '\/app\/settings\/data#close', `data\.flash\./);
  });

  it('/data-deletion says the business deletes it, at once — and promises no operator and no delay (0126)', () => {
    // CC-02a committed to 30 days, an operator's, by hand. Since 0126 the
    // business's own act erases, at once; the page says that, and the days are
    // the operator's safety net for a request still open, never a promise.
    for (const locale of LOCALES) {
      expect(messages[locale]['legal.deletion.step2'], locale).not.toContain('30');
      expect(messages[locale]['legal.deletion.step3'], locale).not.toContain('30');
    }
    expect(messages.en['legal.deletion.step2']).toMatch(/deletes your data there\. It is deleted at once/);
    expect(messages.en['legal.deletion.step3']).not.toMatch(/ask again/i);
  });
});
