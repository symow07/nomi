import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderChatPage } from '../../src/api/web/webChat.js';
import { QUEUES, WOKEN_QUEUES, OUTBOUND_POLL, INBOUND_WORK } from '../../src/queue/boss.js';

/**
 * Rule 197, after the second live test (the owner, 2026-12-15): in the site's window only the messages scroll, and
 * the customer's message and the reply are not held back by a queue's poll.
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

describe('rule 197 · no poll between the customer and the reply', () => {
  it('the inbound and outbound queues wake their workers by NOTIFY, and only those', () => {
    expect([...WOKEN_QUEUES].sort()).toEqual([QUEUES.inbound, QUEUES.outbound].sort());
    const src = readFileSync('src/queue/boss.ts', 'utf8');
    expect(src).toContain('useListenNotify: takesJobs(role),');
    expect(src).toContain('...queueSettings(name),');
    expect(src).toContain('await boss.updateQueue(name, queueSettings(name));');
  });
  it('the poll underneath stays every 2 s (pg-boss would relax it to 30 s once NOTIFY is on)', () => {
    expect(OUTBOUND_POLL).toEqual({ pollingIntervalSeconds: 2, notifyPollingIntervalSeconds: 2 });
    expect(readFileSync('src/worker/main.ts', 'utf8')).toContain('notifyPollingIntervalSeconds: INBOUND_WORK.pollSeconds,');
    expect(INBOUND_WORK.pollSeconds).toBe(2);
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main.match(/boss\.work<DriveJob>\(QUEUES\.outbound, OUTBOUND_POLL,/g)).toHaveLength(2);
  });
});
