import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const src = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('the reply box is drawn only for a conversation a person holds (rule 154)', () => {
  const inbox = src('src/api/web/inbox.ts');
  it('draws no typing box while the assistant holds the conversation or it waits for a person', () => {
    expect(inbox).not.toContain('class="replyform takes"');
    expect(inbox).not.toContain('takingBox(');
    expect(inbox).not.toContain('takeover.replyTakes');
    expect(src('src/core/owner/i18n/messages.ts')).not.toContain("'takeover.replyTakes'");
  });
  it('gives the box both ways back, in sight, and the menu no longer repeats one', () => {
    // The owner, 20:58 UTC: "after this reply" is a tick in the box's menu, still the reply form's own field.
    expect(inbox).toContain('name="handback" value="1" form="reply-form"');
    expect(inbox).toMatch(/class="tk-panel rm-menu"[^\n]*\n\s*\$\{last\}\n\s*\$\{handBack\}/);
    expect(inbox).toContain('<div class="reply-foot"><button class="btn reply-resume" type="submit" formaction="/app/inbox/${cid}/resume" formnovalidate>');
    expect(inbox).not.toContain('action="/app/inbox/${cid}/resume" class="inline"');
  });
  it('keeps the team note, in the head\'s More menu and not under the box', () => {
    expect(inbox).toContain('<form method="post" action="/app/inbox/${cid}/note" class="conv-note">');
    expect(inbox).not.toContain('<details class="conv-note">');
  });
  it('lets the box arrive only where motion is welcome', () => {
    const css = src('src/api/web/conversationDeskStyle.ts');
    const at = css.indexOf('.conv-acts[data-arrives] .card.takeover.owner { animation:nomi-rise');
    expect(at).toBeGreaterThan(css.indexOf('@media (prefers-reduced-motion: no-preference) {'));
  });
});
