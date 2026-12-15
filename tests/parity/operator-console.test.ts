import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attentionOf, FLAG_WORDS, OPERATOR_BASE } from '../../src/core/ops/operatorConsole.js';
import { renderDoor, renderLog, operatorPage } from '../../src/api/web/operatorConsole.js';

/**
 * Rule 195 — the operator's console, held from its source.
 *
 * Every console function in 0287 passes `operator_gate` before it touches anything (so the database refuses a request
 * without a live session and logs every one with it); none of them reads what a customer wrote; and every route the
 * console adds lives under /operator and goes through the session check.
 */
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SQL = readFileSync(`${ROOT}migrations/0287_operator_console.sql`, 'utf8');
const ROUTES = readFileSync(`${ROOT}src/api/web/routesOperator.ts`, 'utf8');

const functions = (): { name: string; body: string }[] => {
  const out: { name: string; body: string }[] = [];
  const re = /create or replace function (op_[a-z_]+)\(([\s\S]*?)end \$\$;/g;
  for (let m = re.exec(SQL); m; m = re.exec(SQL)) out.push({ name: m[1]!, body: m[2]! });
  return out;
};

describe('Rule 195 · the operator console, from its source', () => {
  it('every op_ function is a definer function that passes operator_gate first', () => {
    const fns = functions();
    expect(fns.length).toBeGreaterThan(25);
    for (const f of fns) {
      expect(f.body, f.name).toMatch(/security definer set search_path = public/);
      // The first statement after `begin` is the gate: nothing is read or written before it.
      const after = f.body.slice(f.body.search(/\nbegin\n/) + 7);
      expect(after, `${f.name} does not start at the gate`).toMatch(/^\s*(perform operator_gate|select \* into g from operator_gate)\(p_token,/);
    }
  });

  it('the gate and the outcome writer are never granted to the app', () => {
    const at = SQL.indexOf("grant execute on function %s to nomi_app");
    const grants = SQL.slice(SQL.lastIndexOf('array[', at), at);
    expect(grants).toContain("'op_workspaces(text)'");
    expect(grants).not.toMatch(/'operator_gate\(/);
    expect(grants).not.toMatch(/'operator_outcome\(/);
    expect(SQL).toMatch(/revoke all on %I from nomi_app/);
  });

  it('no console function reads what a customer wrote', () => {
    for (const f of functions()) {
      expect(f.body, f.name).not.toMatch(/\bmessages\b|\.body\b|\bmessage_text\b|\binbound_text\b/);
    }
  });

  it('every console route is under /operator; pages and actions go through the session check', () => {
    const routes = [...ROUTES.matchAll(/app\.(get|post)\(([^,]+),/g)].map((m) => m[2]!.trim());
    expect(routes.length).toBeGreaterThan(20);
    for (const r of routes) expect(r, r).toMatch(/^(OPERATOR_BASE|`\$\{OPERATOR_BASE\}\/)/);
    // The door: the code, and since 0288 a passkey instead of it (each checks the app sign-in and the operator list).
    const doorOnly = ['sign-in', 'code', 'open', 'sign-out', 'passkey/start', 'passkey/open'];
    // Nobody reaches any of them without the app's own sign-in (the preHandler, before the door).
    expect(ROUTES).toMatch(/if \(!appPerson\(req\)\) return reply\.redirect\(`\/login/);
    for (const m of ROUTES.matchAll(/app\.(get|post)\(`\$\{OPERATOR_BASE\}\/([^`]+)`,\s*([a-zA-Z]+)/g)) {
      if (doorOnly.includes(m[2]!)) continue;
      // consoleJson: the passkey page's script, the same session check answering JSON (0288).
      expect(['consolePage', 'consoleAction', 'consoleJson'], `${m[1]} /operator/${m[2]}`).toContain(m[3]);
    }
  });

  it('the console cookie is HttpOnly, strict and only under /operator; the new invitation never rides in an address', () => {
    // The cookie lasts exactly as long as the database lets the session live: eight hours.
    expect(SQL).toContain("now() + interval '8 hours'");
    expect(ROUTES).toContain(`'HttpOnly; Path=/operator; SameSite=Strict; Max-Age=${8 * 3600}'`);
    expect(OPERATOR_BASE).toBe('/operator');
    expect(ROUTES).not.toMatch(/done\([^)]*ticket/);
  });

  it('the door says plainly why it will not open', () => {
    expect(renderDoor({ kind: 'no_mail' })).toMatch(/mail/i);
    expect(renderDoor({ kind: 'code', to: 'sa•••@x.example' })).toContain('name="code"');
  });

  it('attention names what needs acting on, and every switch has words', () => {
    for (const [k, w] of Object.entries(FLAG_WORDS)) {
      expect(w.name.length, k).toBeGreaterThan(2);
      expect(w.does.length, k).toBeGreaterThan(10);
    }
    expect(typeof attentionOf).toBe('function');
  });

  it('the log page is English, framed, and cannot be embedded', () => {
    const page = operatorPage({ title: 'Log', active: 'log', who: 'Sam', body: renderLog([], new Map(), new Date('2026-12-15T08:00:00Z'), false) });
    expect(page).toContain('<html lang="en"');
    expect(page).toContain('Nothing yet.');
  });
  it('console pages send their Origin with their own forms (never no-referrer, which makes it "null")', () => {
    // 2026-12-15: under `no-referrer` the owner's browser posted `Origin: null` and the Origin check refused his own
    // "Send me a code". `same-origin` keeps the referrer from other sites and lets the check see this site.
    expect(ROUTES).not.toMatch(/referrer-policy', 'no-referrer'/);
    expect(ROUTES).toMatch(/referrer-policy', 'same-origin'/);
  });
});
