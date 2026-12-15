import { describe, it, expect } from 'vitest';
import Fastify from 'fastify';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { shell, stylesheetAt, SPECULATION } from '../../src/api/web/layout.js';
import { profileMenu } from '../../src/api/web/profileMenu.js';
import { settingsArea } from '../../src/api/web/settingsArea.js';
import { LIVE_SCRIPT } from '../../src/api/web/liveScript.js';
import { chooseEncoding, registerCompression } from '../../src/api/web/compress.js';

/**
 * Rule 156 (the owner, 2026-12-09) — Help in the profile pop-up, none in the Settings window, no underline on anything
 * one can click, and moving between pages without the wait: pages travel compressed and the next one is prepared on
 * hover. Not the page-to-page animation the owner had removed (page-transitions): nothing is drawn between pages.
 */
const ME = profileMenu('en', { id: 'p-1', name: 'Pat Lee' });
const page = (path: string, me: string | undefined = ME) =>
  shell({ title: 'T', active: 'home', locale: 'en', path, bodyHtml: '<h1 class="page">x</h1>', ...(me ? { me } : {}) });
const railFoot = (html: string) => /<div class="navfoot[^"]*">([\s\S]*?)<\/div>\s*<details class="nav-more"/.exec(html)?.[1] ?? '';

describe('rule 156 · Help lives in the profile pop-up', () => {
  it('the rail has no "?" where the face is drawn; the pop-up has Help right under Settings', () => {
    const html = page('/app/inbox');
    expect(railFoot(html)).not.toContain('data-nav="help"');
    expect(railFoot(html)).toContain('data-nav="search"');
    expect(ME).toMatch(/<nav class="mp-rows mp-settings"[^>]*><a class="mp-row" href="\/app\/settings">[\s\S]*?<\/a><a class="mp-row" href="\/app\/help">[\s\S]*?<span>Help<\/span><\/a>(?:<a class="mp-row mp-install" href="\/app\/install">[\s\S]*?<span>Install Nomi<\/span><\/a>)?<\/nav>/);
    // Rule 191 — the one row after Help is the way to install Nomi.
    expect(ME).toContain('<a class="mp-row mp-install" href="/app/install">');
  });

  it('the phone keeps a way to Help (no face on the phone bar): More still lists it', () => {
    expect(/<div class="nav-more-menu">[\s\S]*?href="\/app\/help"/.test(page('/app/inbox'))).toBe(true);
  });

  it('the Settings window draws no "?", on its menu and on every page in it; other pages keep theirs', () => {
    for (const p of ['/app/settings', '/app/settings/business/profile', '/app/settings/channels', '/app/settings/personal/account'])
      expect(page(p), p).not.toContain('class="help-door"');
    expect(page('/app/inbox')).toContain('class="help-door"');
    expect(page('/app/products')).toContain('class="help-door"');
  });

  it('closing the Settings window goes back to the page it was opened over (Today without the script)', () => {
    expect(settingsArea('<p>x</p>', 'en', '/app/settings', undefined as never)).toContain('<a class="sa-close" href="/app" data-close');
    expect(LIVE_SCRIPT).toContain("note('nomi.back', p + location.search)");
    // The owner (2026-12-14): opened from Today, closed from one of the assistant's pages drawn in the window (rule 158), it still
    // went elsewhere: the window is known by its close, not by an address under /app/settings, and no page inside it is noted.
    expect(LIVE_SCRIPT).toContain("x = doc.querySelector('a[data-close]');\n    if (x) { if (b && b.indexOf('/app') === 0) x.setAttribute('href', b); }\n    else if (p.indexOf('/app') === 0) note('nomi.back', p + location.search);");
    expect(LIVE_SCRIPT).not.toContain("p.indexOf('/app/settings') === 0");
  });
});

describe('rule 156 · nothing one can click is underlined', () => {
  it('the app\'s stylesheets draw no underline at all', () => {
    const html = page('/app/inbox');
    const sheets = [...html.matchAll(/<link rel="stylesheet" href="\/assets\/([^"]+)"/g)].map((m) => m[1]!);
    expect(sheets.length).toBeGreaterThanOrEqual(2);
    for (const f of sheets) {
      const css = stylesheetAt(f)?.css ?? '';
      expect(css.length, f).toBeGreaterThan(0);
      expect(css, f).not.toMatch(/text-decoration(-line)?\s*:\s*underline/);
    }
  });
});

describe('rule 156 · the next page is ready before the click', () => {
  it('every owner page carries the rules once, in the head', () => {
    const html = page('/app');
    expect(html.split('type="speculationrules"').length - 1).toBe(1);
    expect(html.indexOf(SPECULATION)).toBeLessThan(html.indexOf('</head>'));
  });

  it('only the ways between pages are prepared, on hover; never a conversation, a card, a download or a callback', () => {
    const rules = JSON.parse(/^<script type="speculationrules">([\s\S]*)<\/script>$/.exec(SPECULATION)![1]!) as {
      prerender: { where: { and: Record<string, unknown>[] }; eagerness: string }[]; prefetch?: unknown;
    };
    expect(rules.prefetch).toBeUndefined();
    expect(rules.prerender).toHaveLength(1);
    const r = rules.prerender[0]!;
    expect(r.eagerness).toBe('moderate');
    const text = JSON.stringify(r.where);
    for (const way of ['.side a.navlink', '.sect a', '.nav-more-menu a', '.me-pop a.mp-row', '.settings-area a']) expect(text).toContain(way);
    for (const never of ['[data-card]', '[download]', '/app/inbox/*', '/app/conversations/*', '/*.csv', '/*/callback']) expect(text).toContain(never);
    expect(r.where.and[0]).toEqual({ href_matches: '/app/*' });
    // written with "\/": no address in it reads as a link the page draws (a page that must not link a conversation
    // carries no "/app/inbox/"), and nothing in it can close the script early
    expect(SPECULATION).not.toContain('/app/inbox/');
    expect(SPECULATION.slice(0, -'</script>'.length)).not.toContain('</');
  });

  it('a page prepared more than a minute before it is shown is read again', () => {
    expect(LIVE_SCRIPT).toContain("doc.addEventListener('prerenderingchange', function () { if (Date.now() - made > 60000) location.reload(); else ways(); });");
  });

  it('no page-to-page animation came back (page-transitions, 2026-11-27)', () => {
    const html = page('/app/inbox');
    expect(html).not.toContain('view-transition');
    for (const f of [...html.matchAll(/href="\/assets\/([^"]+\.css)"/g)].map((m) => m[1]!))
      expect(stylesheetAt(f)?.css ?? '', f).not.toMatch(/@view-transition|view-transition-name/);
  });
});

describe('rule 156 · pages travel compressed', () => {
  it('brotli first, then gzip; nothing when neither is asked for or both are refused', () => {
    expect(chooseEncoding('gzip, deflate, br, zstd')).toBe('br');
    expect(chooseEncoding('gzip')).toBe('gzip');
    expect(chooseEncoding('br;q=0, gzip;q=0.8')).toBe('gzip');
    expect(chooseEncoding('identity')).toBeNull();
    expect(chooseEncoding(undefined)).toBeNull();
    expect(chooseEncoding('*')).toBe('br');
  });

  const app = async () => {
    const a = Fastify();
    registerCompression(a);
    const big = `<!doctype html><p>${'Rosa asked about the linen shirt. '.repeat(200)}</p>`;
    a.get('/page', async (_q, r) => r.type('text/html; charset=utf-8').send(big));
    a.get('/small', async (_q, r) => r.type('text/html; charset=utf-8').send('<p>hi</p>'));
    a.get('/assets/x.0123456789abcdef.css', async (_q, r) => r.type('text/css').header('cache-control', 'public, max-age=31536000, immutable').send(`a{color:red}\n`.repeat(500)));
    a.get('/file.png', async (_q, r) => r.type('image/png').send(Buffer.alloc(4000, 7)));
    await a.ready();
    return { a, big };
  };

  it('a page is sent compressed, whole, and says it varies by what was asked', async () => {
    const { a, big } = await app();
    const br = await a.inject({ url: '/page', headers: { 'accept-encoding': 'br, gzip' } });
    expect(br.headers['content-encoding']).toBe('br');
    expect(br.headers['vary']).toContain('accept-encoding');
    expect(br.rawPayload.length).toBeLessThan(big.length / 5);
    expect(brotliDecompressSync(br.rawPayload).toString()).toBe(big);
    const gz = await a.inject({ url: '/page', headers: { 'accept-encoding': 'gzip' } });
    expect(gz.headers['content-encoding']).toBe('gzip');
    expect(gunzipSync(gz.rawPayload).toString()).toBe(big);
    const plain = await a.inject({ url: '/page' });
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(plain.body).toBe(big);
  });

  it('a small answer and a picture go as they are; a stylesheet is compressed once and kept', async () => {
    const { a } = await app();
    expect((await a.inject({ url: '/small', headers: { 'accept-encoding': 'br' } })).headers['content-encoding']).toBeUndefined();
    expect((await a.inject({ url: '/file.png', headers: { 'accept-encoding': 'br' } })).headers['content-encoding']).toBeUndefined();
    const one = await a.inject({ url: '/assets/x.0123456789abcdef.css', headers: { 'accept-encoding': 'br' } });
    const two = await a.inject({ url: '/assets/x.0123456789abcdef.css', headers: { 'accept-encoding': 'br' } });
    expect(one.headers['content-encoding']).toBe('br');
    expect(two.rawPayload.equals(one.rawPayload)).toBe(true);
    expect(brotliDecompressSync(two.rawPayload).toString()).toBe(`a{color:red}\n`.repeat(500));
  });
});
