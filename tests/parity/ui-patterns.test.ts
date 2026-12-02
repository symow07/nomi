import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as patterns from '../../src/api/web/patterns.js';
import * as settingsPage from '../../src/api/web/settingsPage.js';
import * as rows from '../../src/api/web/rows.js';
import * as stateBlock from '../../src/api/web/stateBlock.js';
import * as flash from '../../src/api/web/flash.js';
import * as sections from '../../src/api/web/sections.js';
import * as marks from '../../src/api/web/marks.js';
import { button, plainRows, metric, metrics, statusPill, fold } from '../../src/api/web/patterns.js';
import { saveActs, rowAction } from '../../src/api/web/settingsPage.js';
import { settingsApp, drawSettingsPage, mainOf } from './settings-harness.js';

/**
 * Jury fixes, A1 — THE PATTERNS (`docs/UI-PATTERNS.md`, `src/api/web/patterns.ts`). Each helper draws exactly the
 * markup its reference page drew before the helper existed, word for word: a helper that drifts changes every page
 * that uses it, so the look moves only by a decision. And the document and the code name the same parts.
 */
const root = new URL('../../', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, root), 'utf8');

describe('A1 · each helper draws its reference markup', () => {
  it('button: the five kinds, a link never one', () => {
    expect(button({ kind: 'primary', label: 'Save' })).toBe('<button class="btn send" type="submit">Save</button>');
    expect(button({ kind: 'needs', label: 'Send', type: 'button' })).toBe('<button class="btn send needs" type="button">Send</button>');
    expect(button({ kind: 'secondary', label: 'Cancel', type: 'reset' })).toBe('<button class="btn" type="reset">Cancel</button>');
    expect(button({ kind: 'ghost', label: 'Later', type: 'button' })).toBe('<button class="btn ghost" type="button">Later</button>');
    expect(button({ kind: 'danger', label: 'Remove <b>', attrs: ' data-confirm="Sure?"' }))
      .toBe('<button class="btn danger" type="submit" data-confirm="Sure?">Remove &lt;b&gt;</button>');
  });
  it('button is what the template\'s Save and row acts already draw (Settings › Name and identity)', () => {
    expect(saveActs('en')).toBe(`<div class="set-save">${button({ kind: 'primary', label: 'Save' })}${button({ kind: 'secondary', label: 'Cancel', type: 'reset' })}</div>`);
    expect(rowAction({ action: '/x', label: 'Remove', danger: true })).toContain(button({ kind: 'danger', label: 'Remove' }));
  });
  it('plainRows: Books settings › Country and tax, sales tax by state', () => {
    expect(plainRows(['<span>A</span><span>1</span>', { html: 'b', muted: true }]))
      .toBe('<ul class="rows"><li class="row"><span>A</span><span>1</span></li><li class="row muted">b</li></ul>');
    expect(plainRows(['x'], { status: true })).toBe('<ul class="rows" role="status"><li class="row">x</li></ul>');
  });
  it('metric: Reports, Summary and Activity', () => {
    expect(metrics([metric('New customers', '3'), metric('A & B', '<bdi>4</bdi>')]))
      .toBe('<dl class="result-rows"><div class="result-row"><dt>New customers</dt><dd>3</dd></div><div class="result-row"><dt>A &amp; B</dt><dd><bdi>4</bdi></dd></div></dl>');
  });
  it('statusPill: Books › Close the year', () => {
    expect(statusPill('ok', 'Clear')).toBe('<span class="pill ok">Clear</span>');
    expect(statusPill('warn', '3 <waiting>')).toBe('<span class="pill warn">3 &lt;waiting&gt;</span>');
  });
  it('fold: Settings › Channels, a requirement this page cannot see', () => {
    expect(fold('Name', '<span class="req-how">How</span>')).toBe('<details class="note-fold"><summary>Name</summary><span class="req-how">How</span></details>');
    expect(fold('N', 'b', { open: true })).toBe('<details class="note-fold" open><summary>N</summary>b</details>');
  });
});

describe('A1 · the reference pages draw through the helpers', () => {
  it('each reference renderer imports its part from patterns.ts and no longer writes it by hand', () => {
    const src = (f: string) => read(`src/api/web/${f}`);
    expect(src('analytics.ts')).toMatch(/import \{ metric, metrics \} from '\.\/patterns\.js'/);
    expect(src('analytics.ts')).not.toContain('class="result-row');
    expect(src('booksClose.ts')).toMatch(/import \{ statusPill \} from '\.\/patterns\.js'/);
    expect(src('booksCountry.ts')).toMatch(/import \{ plainRows \} from '\.\/patterns\.js'/);
    expect(src('channels.ts')).toMatch(/import \{ fold as optionalFold \} from '\.\/patterns\.js'/);
    expect(src('channels.ts')).not.toContain('class="note-fold"');
  });
  it('Settings › Name and identity draws the page header, form rows and Save of the template', async () => {
    const app = settingsApp();
    const { status, html } = await drawSettingsPage(app, '/app/settings/assistant/name', 'en');
    expect(status).toBe(200);
    const main = mainOf(html);
    expect(main).toContain('<h1 class="page">');
    expect(main).toContain('class="setrow');
    expect(main).toContain(saveActs('en'));
    await app.close();
  });
});

describe('A1 · docs/UI-PATTERNS.md and patterns.ts name the same parts', () => {
  const doc = read('docs/UI-PATTERNS.md');
  const table = doc.split('\n').filter((l) => /^\| \d+ \|/.test(l));
  const helpers = { ...patterns, ...settingsPage, ...rows, ...stateBlock, ...flash, ...sections, ...marks };
  it('twelve patterns, each with a helper one of the named files exports', () => {
    expect(table).toHaveLength(12);
    for (const line of table) {
      const named = [...(line.split('|')[3] ?? '').matchAll(/`([A-Za-z]+)`/g)].map((m) => m[1]!);
      expect(named.length, line).toBeGreaterThan(0);
      for (const h of named) expect(helpers, `${h} (${line.split('|')[2]!.trim()})`).toHaveProperty(h);
    }
  });
  it('every helper patterns.ts exports is in the document', () => {
    for (const name of Object.keys(patterns)) {
      expect(doc, name).toContain(`\`${name}\``);
    }
  });
});
