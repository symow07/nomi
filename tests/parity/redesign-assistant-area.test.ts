import { describe, it, expect } from 'vitest';
import { sectionSidebar } from '../../src/api/web/sections.js';
import { assistantSection, assistantArea } from '../../src/api/web/assistantArea.js';
describe('Assistant pages keep their frame; since rule 158 the frame is drawn inside the Settings window',()=>{
 it('selects the canonical and command-response sections without taking Settings',()=>{
  for(const [path,section] of [['/app/assistant','overview'],['/app/assistant/ask/history','ask'],['/app/advisor','ask'],['/app/knowledge/from-page/a','knowledge'],['/app/sandbox/message','practice'],['/app/assistant/review','review'],['/app/assistant/activity?page=2','activity']])expect(assistantSection(path!)).toBe(section);
  expect(assistantSection('/app/assistant/permissions')).toBe(null);
  // The navigation block (2026-11-25): the area's sections are the shell's sidebar; the frame is only the frame.
  expect(assistantArea('<h1>Daily work</h1>','en','/app/assistant/practice')).toBe('<div class="assistant-area"><div class="aa-content"><h1>Daily work</h1></div></div>');
  // Rule 158: the sidebar beside Practice is Settings', with the assistant's pages in it and Practice lit, once.
  const html=sectionSidebar('en','settings','/app/assistant/practice');
  expect(html).toContain('href="/app/assistant/practice" aria-current="page"');expect(html).toContain('href="/app/assistant/permissions"');
  expect(html.match(/aria-current/g)).toHaveLength(1);
 });
});
