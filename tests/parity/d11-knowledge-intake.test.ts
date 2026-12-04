import { describe, it, expect } from 'vitest';
import { siteLinks, documentKind, docxText, xlsxText, documentText, unzip, renderIntakeForms } from '../../src/api/web/knowledgeIntake.js';
import { zipOf, DOCX, XLSX } from '../fixtures/d11-documents.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * Jury fix D11 (AGENT-12, AGENT-M1) — the pure parts of the new ways in: a site's pages, found from its home page
 * (the shipping and returns pages first and ticked), and the text of a Word document, a spreadsheet or a text file,
 * opened here without asking any model. A zip that would open past its cap is not read.
 */

describe("D11 · a site's pages, from its home page", () => {
  const home = `<a href="/">Home</a><a href="/collections/all">Shop</a><a href="/pages/about-us">About us</a>
    <a href="https://www.shop.example/policies/refund-policy">Refund policy</a><a href="/pages/shipping?ref=nav#top"><span>Shipping</span></a>
    <a href="/pages/shipping">Shipping again</a><a href="https://elsewhere.example/pages/returns">Their returns</a>
    <a href="/cart">Cart</a><a href="/pages/faq">FAQ</a><a href="mailto:hi@shop.example">Mail</a><a href="/files/size.pdf">Size guide PDF</a>`;
  const links = siteLinks(home, 'https://shop.example/');

  it('the home page leads; shipping and returns come next and are ticked; other sites, carts and files are left out', () => {
    expect(links.map((l) => l.url)).toEqual([
      'https://shop.example/',
      'https://shop.example/pages/shipping',
      'https://www.shop.example/policies/refund-policy',
      'https://shop.example/pages/faq',
      'https://shop.example/pages/about-us',
    ]);
    expect(links.filter((l) => l.suggested).map((l) => l.label)).toEqual(['Shipping', 'Refund policy']);
    expect(links[0]!.suggested).toBe(false);
  });

  it('a site with many pages lists at most the cap', () => {
    const many = Array.from({ length: 40 }, (_, i) => `<a href="/pages/help-${i}">Help ${i}</a>`).join('');
    expect(siteLinks(many, 'https://shop.example/')).toHaveLength(12);
  });
});

describe('D11 · documents, opened here', () => {
  it('knows a file by its own bytes: a name alone never makes a PDF, and a binary is not text', () => {
    expect(documentKind(Buffer.from('%PDF-1.7 x'), 'list.txt')).toBe('pdf');
    expect(documentKind(DOCX, 'Policies.docx')).toBe('docx');
    expect(documentKind(XLSX, 'Prices.xlsx')).toBe('xlsx');
    expect(documentKind(Buffer.from('a,b\n1,2'), 'list.csv')).toBe('text');
    expect(documentKind(Buffer.from('not a pdf'), 'list.pdf')).toBeNull();
    expect(documentKind(Buffer.from([0x41, 0, 0x42]), 'list.txt')).toBeNull();
    expect(documentKind(DOCX, 'Policies.zip')).toBeNull();
  });

  it('a Word document is its paragraphs, a line each', () => {
    expect(docxText(DOCX)).toBe('Shipping & returns\nWe ship within 2 business days.\nReturns are free for 30 days.');
  });

  it('a workbook is its rows, a line each, cells joined; shared strings and numbers', () => {
    expect(xlsxText(XLSX)).toBe('Product · Size\nGlow serum · 30 ml · 24');
  });

  it('a stored (uncompressed) entry opens too; a text file loses its byte-order mark; a broken zip is nothing', () => {
    expect(docxText(zipOf({ 'word/document.xml': '<w:p><w:t>Stored.</w:t></w:p>' }, true))).toBe('Stored.');
    expect(documentText(Buffer.from('﻿Hello there'), 'text')).toBe('Hello there');
    expect(docxText(Buffer.from('PK\u0003\u0004 not really a zip'))).toBeNull();
  });

  it('a zip that would open past its cap is not read (no zip bomb)', () => {
    const bomb = zipOf({ 'word/document.xml': 'a'.repeat(21 * 1024 * 1024) });
    expect(bomb.length).toBeLessThan(100_000);
    expect(unzip(bomb, () => true)).toBeNull();
  });
});

describe('D11 · the forms, in every locale', () => {
  it('a site form and a file form; PDF offered only where it can be read; refusals are alerts', () => {
    for (const l of LOCALES) {
      const html = renderIntakeForms(l, { pdf: true });
      expect(html, l).toContain('action="/app/assistant/knowledge/site"');
      expect(html, l).toContain('enctype="multipart/form-data"');
      expect(html, l).toContain('accept=".pdf,application/pdf,.docx,.xlsx,.csv,.txt"');
    }
    expect(renderIntakeForms('en', { pdf: false })).toContain('accept=".docx,.xlsx,.csv,.txt"');
    const bad = renderIntakeForms('en', { pdf: true, fileError: 'not_a_document' });
    expect(bad).toContain('role="alert" id="file-err">That file is not one that can be read here.');
    expect(renderIntakeForms('en', { pdf: true, fileError: 'reader_failed' })).toContain('Reading could not be done just now');
  });
});
