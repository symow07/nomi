# UI patterns

The parts every owner page is built from (jury fixes, thread A). Each pattern has **one helper** in
`src/api/web/patterns.ts` or, where it had one before, in the file named below, **one reference page** that draws it correctly by the rules in force, and the styles it
already had. Nothing in this file changes the look: the theme, the tokens, the type and spacing scales and every rule
in `docs/team/rules.md` stay as they are (master prompt §2).

**How to use it.** A new page imports its parts from `patterns.ts` and draws nothing by hand. A page that draws a part
by hand is drift; "Drift found" under each pattern lists what thread A's item A5 brings back, and which page owner it
is reported to. `tests/parity/ui-patterns.test.ts` holds every helper to its reference markup word for word, and holds
that each pattern below names a helper `patterns.ts` exports.

**Proof that writing the helpers changed nothing (A1, 2026-12-01).** Every page the quiet-database harness can draw
(78 addresses × 5 languages = 390 pages) was rendered before and after the reference pages were switched to the
helpers. The two sets are byte-identical, apart from the random reference number an error page prints. The
stylesheets were not touched, so no pixel can have moved.

| # | Pattern | Helper (`patterns.ts`, `settingsPage.ts`, `rows.ts`, `stateBlock.ts`, `flash.ts`, `sections.ts`, `marks.ts`) | Reference page |
|---|---|---|---|
| 1 | Button | `button` | Settings › Name and identity (Save, Cancel) |
| 2 | Switch | `rowSwitch` | Settings › Team, "in turn" |
| 3 | List row | `plainRows` (a plain list), `searchList` + `listRow` (a list over ten rows) | Books settings › Country and tax, sales tax by state |
| 4 | Number with a label | `metric`, `metrics` | Reports (`/app/results`), Summary and Activity |
| 5 | Empty state | `stateBlock`, `stateNext` | Customers › Labels; Books › Invoices |
| 6 | Notice | `flashBanner` (after an act), `setNotice` (a line that stays on the page) | Settings › Hours and closures (removed, with Undo); Settings › Reply permissions |
| 7 | Section sidebar | `sectionSidebar`, `sectionChooser` | Customers, Products, Books |
| 8 | Status mark | `statusPill` (a state in a word), `shape` (the mark beside a word) | Books › Close the year, the checklist and the years |
| 9 | Form field | `setRow` (`fieldRow`), `setSection`, `rowsCard`, `cardActs` (the add act at a card's end) | Settings › Name and identity |
| 10 | Fold | `fold` | Settings › Channels, "Who your assistant may message", a requirement this page cannot see |
| 11 | Save placement | `saveForm` + `saveActs`; `rowAction` for an act inside a row; `dangerZone` last | Settings › Name and identity |
| 12 | Page header | `pageHead` | every Settings page |

---

## 1 · Button

- **What:** an act. `primary` (`btn send`) is the one act a page exists for, at most one per page (the surface walk
  holds it); `needs` (`btn send needs`) is that act where it waits for the owner; `secondary` (`btn`) any other act;
  `ghost` a quiet one beside it; `danger` one that removes, and it always asks first (`data-confirm`).
- **A link is never a button.** Going somewhere is a door: `deeper` ("Next ›") or `back` ("‹ Back"). The surface walk's
  buttons-and-doors check holds it (`tests/parity/buttons-and-doors.ts`).
- **Styles:** `.btn` and its kinds in `layout.ts`; graphite is the primary fill (rule 25).
- **Drift found:** 290 buttons are written by hand (`class="btn…"` literals) across the pages; 5 links still wear
  `class="btn"`. The filter buttons ("Show", "Show results", "Show agenda") are drawn as primary acts but only filter
  (DESIGN-7, DESIGN-27). **Since A5** a filter applies when a choice changes: its form carries `data-apply`, its Apply
  button `data-apply-btn`, and the shared script (`applyOnChange` in `liveScript.ts`) submits it and puts the button
  out of sight; a typed search waits for Enter; with no script the button is drawn (`tests/parity/apply-on-change.test.ts`).

## 2 · Switch

- **What:** on or off, acting at once. A real button with `role="switch"` in its own small form, the words On / Off
  beside the track; it asks first when turning it is risky (rule 104, condition 2: anything in a row acts at once,
  fields wait for Save).
- **Styles:** `.set-switch`, `.set-track`, `.set-state` in `settingsAreaStyle.ts`; 44 px tall on a phone
  (`tests/integration/settings-template.test.ts`).
- **Drift found (DESIGN-22):** the same on/off idea is also drawn as a native checkbox that waits for Save ("Send the
  morning summary" on Notifications; "It comes off the first order" on How you sell), as the word "Off" with a
  "Turn on" button (Customers › Feedback), as a "Wait for my OK" button and a second switch style for follow-ups (Reply permissions). 4 pages use
  `rowSwitch` (Team, Knowledge, Shopify orders, the Ask Nomi history); 37 checkboxes exist, most of them real choices inside a form, which stay checkboxes.
- **Since A5 the shape says when a change counts:** the switch acts at once; a tick box is a field that waits for the
  page's Save, and never wears the switch's track. Feedback's "Turn on" is the switch; the follow-up rule's "On" is a
  tick box. "Wait for my OK" stays a button in its row: sending alone is earned per kind (rule 63), not a plain on/off
  (`tests/parity/one-switch.test.ts`).

## 3 · List row

- **What:** one item per line, its words on the start side and what follows them (a figure, a status mark, an act) on
  the end side; stacked on a phone. A list over ten rows gets a search box and shows 25 at a time (`searchList`,
  `listRow`).
- **Styles:** `.rows`, `.row` in `layout.ts`.
- **Drift found:** the Inbox and Customers rows (`.cr-*`, `.inbox-*`) are their own lists by rule 20 and rule 88; they
  stay. About 30 other row classes (`prow`, `rbrow`, `hrow`, `sp-row`, `mp-row`…) are page-local; A5 reports each to
  its page's owner.

## 4 · Number with a label

- **What:** a figure and what it counts, one per line: the label on the start side, the figure on the end side, in a
  description list. The figure comes from `values.ts`, isolated where the page is right to left (rule 38).
- **Styles:** `.result-rows`, `.result-row` in `layout.ts`.
- **Drift found (DESIGN-26):** the setup view of Reports draws the figure inline with its door about 1,000 px away;
  the monthly report draws the door first and the figure last; Books' overview fills its figures with instructions.
  The approved chart (A2) adds a trend beside a metric, not a new metric.

## 5 · Empty state

- **What:** a page with nothing to show says which nothing it is (`empty`, `nomatch`, `loading`, `error`, `forbidden`,
  `unavailable`): its own heading, one short sentence, and one next step (UI correction F47).
- **The next step** is a door (`stateNext`) when it goes to another page, and a button when it acts on this one. §3 of
  the master prompt: every empty page offers the one action that fills it.
- **Styles:** `.state`, `.state-h`, `.state-p`, `.state-next` in `stateBlockStyle.ts`.
- **Drift found (DESIGN-23):** 18 pages use `stateBlock`; 35 places still draw the older grey `.empty` card, many with
  no next step. Invoices draws a full filter bar over a list of zero. **Since A5:** Invoices with none is its empty state
  alone (no filters, "New invoice" once); Labels names the real place (a customer's Labels). The remaining `.empty`
  lines sit inside a section whose next step is the form beside them (closures, first e-mails) or have nothing for
  the owner to do (no sample asked for).

## 6 · Notice

- **What, after an act:** `flashBanner` — the one notice a page shows after something was done, from the flash cookie;
  a page never paints its own (CLAUDE.md "a page never paints its own notice"). It may carry Undo or a door.
- **What, on the page:** `setNotice` — a safety or honesty line that stays beside what it is about (rule 104). §3.5:
  at most one per settings page, never before the first field.
- **Styles:** `.flash` in `layout.ts`; `.set-note` in `settingsAreaStyle.ts`.
- **Drift found (DESIGN-7, DESIGN-32):** Business profile shows three notices before any field; 10 places draw a
  page-local `class="note…"` line.

## 7 · Section sidebar

- **What:** the second layer of navigation (rule 103): the area's name, then its groups and items, one "you are here";
  on a phone and from 721 to 960 px it becomes the chooser at the top of the page.
- **Styles:** `sectionsStyle.ts`.
- **The Inbox list and a conversation draw their own column instead** (rule 103, rule 88): that is by rule, not drift.
- **Drift found (DESIGN-5):** inside the Inbox the column changes shape between the list, a conversation, Saved replies
  and the Copilot view (counts and "With your team" come and go). Reported to thread C (the Inbox) and thread E (the
  navigation). **Since A5** the list's own column has the sidebar's "Views" and "Tools" headings and an icon on every
  item, and its tools are items, not chevron doors; counts and "With your team" in the section sidebar are thread E's
  E12 (IA-M7, DESK-43).

## 8 · Status mark

- **What:** a state said in a word, on its tone: `ok`, `warn`, `bad`, `owner`, `muted`. The word always says the
  state; the tone only repeats it, so it reads in any colour scheme (rule 25: a state colour needs a state-named
  class). `shape` is the small mark that may sit before a word (`ok`, `waiting`, `chore`, `failed`, `you`).
- **Styles:** `.pill` and its tones in `layout.ts`; `.shape` in `marks.ts`.
- **Drift found (DESIGN-M11, DESIGN-42):** orders draw their status as plain text; conversations, orders and the
  catalogue each say status differently. 100 hand-drawn `class="pill …"` in 35 files, including a `stop` tone that is
  not one of the five. The list-row status mark ("Needs you", "Done", "Off") is one of the six approved new patterns
  (A2), built from this one.

## 9 · Form field

- **What:** a row (rule 104): the label with at most one line of help on the start side, its control on the end side,
  stacked on a phone; the field's own error under it (`role="alert"`); "Needed" marks a field setup waits for.
  Fields are always visible.
- **Styles:** `.setrow`, `.fr-l`, `.fr-name`, `.fr-desc`, `.fr-c` in `layout.ts` and `settingsAreaStyle.ts`.
- **Drift found:** forms outside Settings (Books' new invoice and new entry, Products' price form) draw `fld` labels
  stacked over their inputs; the checkbox "No number on this bill" sits above its label (DESIGN-25). Reported to
  threads I and G.

## 10 · Fold

- **What:** something optional or advanced behind its name, closed by default. **A fold never holds the page's main
  task** (A8, DESIGN-50).
- **Styles:** `.note-fold` in `layout.ts`.
- **Drift found (DESIGN-50):** 112 folds in 46 files, in about a dozen styles (`record-section`, `pd-change`,
  `sa-subject`, `ak-add`, `seq-edit`…). The WhatsApp catalogue page has 26; a product's own page puts its editing in
  four. A8 reports each offending page to its owner.

## 11 · Save placement

- **What:** one Save per page, labelled exactly "Save", at the END of the form with Cancel beside it; not sticky; no
  autosave (rule 104). Anything inside a table or list row acts at once in its own small form (`rowAction`,
  `rowSwitch`). Leaving with a changed field asks first, in the browser's own words. The danger zone comes last.
  §3.6: no control more than one phone screen above its Save; a long form is split, never stretched.
- **Styles:** `.set-form`, `.set-save` in `settingsAreaStyle.ts`.
- **Drift found (DESIGN-6, DESIGN-8):** Save sits on the start side on some pages and the end side on others; on Reply
  permissions the riskiest choice sits about 1,500 px above its Save; Team's "Away until" dates are saved by the Save
  of an unrelated section. Fourteen words for Save (A6's verb table). **Since A5** every form row of acts (Settings'
  `.set-save`, a card's `.fr-acts`, an edit fold's, `.savebar`) sits at the form's end on the start side
  (`tests/parity/save-placement.test.ts`).

## 12 · Page header

- **What:** the page's one `<h1>`, which IS the label of the menu item that opened it, word for word (rule 104; A3
  holds it for every area), and at most one line under it. A longer explanation goes to the page's help panel.
- **Styles:** `h1.page`, `.set-lede` in `layout.ts` and `settingsAreaStyle.ts`.
- **Drift found (IA-13, DESIGN-17, AGENT-38):** 21 pages use `pageHead`; 96 write `<h1 class="page">` by hand; 24
  sidebar labels differ from the title of the page they open (the baseline crawl).

---

## 13 · Verbs on buttons (A6; approved by Symow 2026-12-03, Q-A4)

One word per job, so the owner learns a button once (DESIGN-8: fourteen ways to say Save, eleven to say Add, six to say
Filter). Built from what the rules already prefer: rule 104 says exactly "Save"; lists use "Add". A button's label is
the verb alone where the page head already names the thing, and the verb with its noun on a door that opens a form
from somewhere else ("Add a customer").

| Verb | Its one job | Said today (examples) | Becomes |
|---|---|---|---|
| **Save** | Keeps the fields of this page or form. | Save the details · Save these details · Save the prices · Save the procedure · Save the schedule · Save the photo · Save draft changes · Save note · Save correction · Keep these columns | **Save** |
| **Add** | Puts one more thing into a list. The door or the form's heading says "Add" and its noun; the form's own button says "Add". | Add to the team · Add this assistant · Add to the list · Add to my list · Add these days · Add this · Add it · Add the state · Add the category · Keep it (a receipt) | **Add** (button) · **Add a customer** (door, heading) |
| **Create** | The button of a form that makes a new document standing on its own: an invoice, a credit note, an entry. The door says "New …". | Save the draft (on a new invoice, credit note or entry) | **New invoice** (door) · **Create** (button) |
| **Apply** | The button of a filter or view form. With scripts a filter will apply on change and the button goes (A5); without them it says "Apply". | Show · Show results · Show view · Show agenda · Show these figures | **Apply** |
| **Search** | The button of a form that is only a search box. | Find · Show results (a search alone) | **Search** |
| **Remove** | Takes a thing out of a list; it can be added back. | Remove the photo · Remove the key | **Remove** |

**Kept, each for one job of its own** (not merged into the five):

- **Delete**: erases for good, and always asks first (a customer's data, a conversation).
- **Discard**: throws away a draft that never left.
- **Record**: only in the books, where an entry or a bill is written into them for good. "Record and post" and "Save to the books" become **Record**.
- **Confirm**: the owner's go-ahead that lets something happen (an order, the name customers see).
- **Change**: a link to where a setting lives ("Change the time zone"). **Edit** is kept only for a draft's own words.
- The product's own acts keep their words: **Send, Approve, Stop, Turn on / Turn off, Teach, Connect**.

Translations: each verb is ONE key per language — `autonomy.save` (`SAVE_KEY`) and `verb.add`, `verb.create`,
`verb.apply`, `verb.search`, `verb.remove`, `verb.record` — so a button points at the shared key and is never written
again per page. `tests/parity/verb-table.test.ts` holds it: on every page the quiet-database harness draws, in all five
languages, a submit button never says a retired wording.

Left as they are, on purpose: a button that names a place outside Nomi ("Add to WhatsApp", "Remove from WhatsApp"),
a bulk act that names what it takes ("Add the ticked customers", "Add these products"), the books' one-off acts
("Add a closing journal (CL)", "Add the CGNC chart"), the door pages (sign-up, password), and "Keep the change" (a
decision between two outcomes, not a save).

## The six approved new patterns (A2)

Approved by Q13 (master prompt §2). Each is built from the parts above and the shell's own values; the only new
styles are the few lines that place them (`patternsStyle.ts`). Every one is drawn on the gallery,
`/app/settings/components`, in every language, before any page uses it. A page owner who needs a seventh writes it
under "Questions for Symow" in `docs/product/JURY-FIXES.md` instead of drawing it.

| # | Pattern | Helper (`patterns.ts`) | Built from | First page that will use it |
|---|---|---|---|---|
| 13 | Line chart | `lineChart` | Copilot's picture "This month against last month" (its styles as they are; Copilot now draws through it) | Reports (thread K), Books overview (thread I) |
| 14 | Who is looking | `viewingMark` | a face (`faces.ts`, size xs) and one line of words | the conversation page (thread C) |
| 15 | Side panel | `sidePanel` | a card's surface and lift, a heading, a close door with the shell's close icon | help (thread E), Copilot (thread H) |
| 16 | Conversation on a phone | `fullOnPhone` | the conversation as drawn, a way back (`back`); at 720 px and narrower it takes the whole screen | the conversation page (thread C, F1) |
| 17 | Search with results | `searchWithResults` | a plain GET form, results as doors on `plainRows`, the template's "Nothing matches" | Settings search (thread S), global search (thread E) |
| 18 | Where a row stands | `rowStatus` | `statusPill`, in three words: Needs you, Done, Off | Settings rows (thread S), the Inbox (thread C) |

Rules each one keeps:

- **Line chart:** its legend says each line in words with its total, so the picture is never the only way to read it;
  time runs left to right on an Arabic page too (rule 85). A chart with fewer than two points is not drawn.
- **Who is looking:** a name and a face, never a colour alone; said once, at the top of what is being looked at.
- **Side panel:** beside the page, never over what it explains (DESIGN-39); its close is a door, so it works with no
  script.
- **Conversation on a phone:** the customer's own words are never cut (DESIGN-2); the way back is always on screen.
- **Search with results:** works with no script; "nothing matches" is said, never an empty space.
- **Where a row stands:** rows that need the owner come first (master prompt §3.2); the word says the state.

## Questions for Symow (A1)

These are choices the rules do not make. Each is also listed in `docs/product/JURY-FIXES.md` "Questions for Symow"; until
answered, the recommended answer is what the helpers draw.

1. **An empty state's next step: a door or a button?** The rules say a link is never drawn as a button, and the
   jury (DESIGN-23) wants a button on every empty page. Recommended: a button when the step acts on this page (Add a
   label here), a door when it goes to another page (Add a product opens the add page), drawn larger than today's
   small door so it reads as the next step.
2. **Status: one word on a tone (`statusPill`) or a mark before a word (`shape`)?** Both are used for the same states.
   Recommended: the pill for a state that belongs to a thing (an order is Confirmed), the mark for a count that waits
   on the owner (3 waiting). Both say the word.
3. **Number with a label: figure on the end side (Reports) everywhere?** The monthly report and the setup view draw it
   two other ways. Recommended: yes, the Reports layout; a door, where there is one, is the label itself.
