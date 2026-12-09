import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { messages, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * Jury fixes, A6 — THE VERB TABLE (`docs/architecture/UI-PATTERNS.md` §13; DESIGN-8). A button that saves says Save, one that adds
 * to a list says Add, a filter says Apply, a search box Search, a new document's form Create, a list's take-out Remove,
 * and the books' writing-in Record — each ONE key per language, so the words cannot drift page by page again.
 */
const root = new URL('../../', import.meta.url);
const web = new URL('src/api/web/', root);
const sources = readdirSync(web).filter((f) => f.endsWith('.ts')).map((f) => ({ f, s: readFileSync(new URL(f, web), 'utf8') }));

/** The button wordings the table retired: no renderer may label a button with them any more. */
const RETIRED: readonly MessageKey[] = [
  // Save
  'books.bank.columns.save', 'books.entry.saveDraft', 'books.fec.filename.save', 'booksSpending.recurring.save', 'booksSpending.saveChanges',
  'conv.note.save', 'knowledge.correct.save', 'procedures.save', 'product.photo.save', 'product.save.details', 'product.save.prices',
  'prospects.key.save', 'samples.requests.address.save', 'seq.step.save', 'spotcheck.fixSave', 'voice.correctSave', 'waCatalog.save',
  // Add
  'allowlist.add', 'assistants.add.button', 'books.country.addState', 'booksSpending.categories.add', 'closures.add.button',
  'contacts.add.button', 'people.add.button', 'prices.volume.add', 'prospects.add.button', 'seq.step.addButton', 'books.papers.keep',
  // Apply and Search
  'adSpend.show', 'area1.calendar.showDay', 'area2.inbox.show', 'books.bank.show', 'booksArea.show', 'booksDocs.show', 'booksSpending.show',
  'calendar.buyer.show', 'customers.show', 'products.show', 'buyers.search.go', 'samePerson.find', 'monthReport.picker.show',
  // Remove and Record
  'product.photo.remove', 'prospects.key.remove', 'booksSpending.post', 'booksSpending.bill.record', 'booksArea.save',
];

describe('A6 · the verb table', () => {
  it('no renderer labels a button with a retired wording', () => {
    const found = RETIRED.flatMap((k) => sources.filter(({ s }) => s.includes(`'${k}'`)).map(({ f }) => `${k} in ${f}`));
    expect(found).toEqual([]);
  });

  it('each verb is one key, written in every language, and no two verbs share a word', () => {
    const VERBS: readonly MessageKey[] = ['autonomy.save', 'verb.add', 'verb.create', 'verb.apply', 'verb.search', 'verb.remove', 'verb.record'];
    for (const locale of LOCALES) {
      const words = VERBS.map((k) => messages[locale][k]);
      expect(words.every((w) => typeof w === 'string' && w.length > 0), locale).toBe(true);
      expect(new Set(words).size, `${locale}: ${words.join(' · ')}`).toBe(VERBS.length);
    }
    expect(VERBS.map((k) => messages.en[k])).toEqual(['Save', 'Add', 'Create', 'Apply', 'Search', 'Remove', 'Record']);
  });

  it('the buttons point at the shared keys', () => {
    const uses = (k: string) => sources.filter(({ s }) => s.includes(`'${k}'`)).length;
    for (const k of ['verb.add', 'verb.create', 'verb.apply', 'verb.search', 'verb.remove', 'verb.record']) expect(uses(k), k).toBeGreaterThan(0);
  });

  it('a read receipt drafts a NEW entry: its button says Create, not Save', () => {
    const papers = sources.find(({ f }) => f === 'booksPapers.ts')!.s;
    const form = /action="\/app\/books\/papers\/\$\{esc\(p\.id\)\}\/draft"[^]*?<\/form>/.exec(papers)![0];
    expect(form).toContain("t(locale, 'verb.create')");
    expect(form).not.toContain("'autonomy.save'");
  });
});
