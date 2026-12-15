import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderChatPage } from '../../src/api/web/webChat.js';
import { OUTBOUND_POLL, INBOUND_WORK } from '../../src/queue/boss.js';

/**
 * Rule 197, after the second live test (the owner, 2026-12-15): in the site's window only the messages scroll, and
 * the reply is not held back by a slow queue poll.
 */
const now = new Date('2026-12-15T12:00:00Z');
const lines = Array.from({ length: 12 }, (_, i) => ({ id: String(i), mine: i % 2 === 0, text: `line ${i}`, at: now }));
const page = (framed: boolean) => renderChatPage({ locale: 'en', key: 'K', business: 'Atlas', mark: '12', now, embed: 'v1', framed,
  lines, look: { tone: '#1a7f5a', greeting: 'Hi', questions: [], logo: null } });

describe('rule 197 · a steady window', () => {
  it('only the messages scroll: the page itself never does, and a scroll past the end stops there', () => {
    const html = page(true);
    expect(html).toMatch(/body:has\(> main\.chat-main\.framed\) \{ overflow:hidden; overscroll-behavior:none; \}/);
    expect(html).toMatch(/\.framed \.chat-body \{[^}]*overflow:auto;[^}]*position:relative;[^}]*overscroll-behavior:contain;/);
    // the customer's hidden "You" label is placed inside its own line, never against the page
    expect(html).toContain('.chat-line.mine { position:relative; }');
  });
  it('the script scrolls the message list, not the page, in the window', () => {
    const html = page(true);
    expect(html).toContain("var B=document.querySelector('main.framed .chat-body');if(B)B.scrollTop=B.scrollHeight;");
    expect(html).toContain('function down(){if(B)B.scrollTop=B.scrollHeight;}');
    expect(html).toContain('function hold(fn){if(B){fn();return false;}');
    expect(html).toContain("if(!kept&&low&&last){if(B)down();else last.scrollIntoView({block:'nearest'});}");
  });
  it('the full page (not in a window) keeps scrolling as a page', () => {
    const html = page(false);
    expect(html).not.toContain('class="chat-main framed"');
  });
});

describe('rule 197 · the reply leaves quickly', () => {
  it('the outbound queue is asked every 0.5 s, by both of its registrations', () => {
    expect(OUTBOUND_POLL).toEqual({ pollingIntervalSeconds: 0.5 });
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main.match(/boss\.work<DriveJob>\(QUEUES\.outbound, OUTBOUND_POLL,/g)).toHaveLength(2);
  });
  it('the inbound queue keeps several workers whose 2 s polls are spread apart', () => {
    expect(INBOUND_WORK.pollSeconds).toBe(2);
    expect(INBOUND_WORK.workers).toBeGreaterThanOrEqual(3);
  });
});
