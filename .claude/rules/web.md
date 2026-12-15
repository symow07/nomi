---
paths:
  - "src/api/web/**"
  - "src/api/site/**"
---

# src/api/web: the owner's pages

Server-rendered HTML for everything under `/app`, plus sign-in and the legal pages. No client framework; one script
(`liveScript.ts`) and content-hashed stylesheets.

## How it is laid out

- `app.ts` builds the kit (`buildWebKit`: session, guards, page helpers) and registers fourteen `routes<Area>.ts`
  files. **A new route goes in its area's file**, never in `app.ts`. Put a helper in the kit only when two areas use it.
- One render file per page or area (`inbox.ts`, `splitToday.ts`, `books*.ts`, `settings*.ts`). A render function
  takes data and a locale and returns a string. It does not query.
- `layout.ts` holds the shell, the navigation, the base stylesheet and `assetAt`. Area styles are in `*Style.ts`.
- `say.ts` gives a request its workspace facts (`withWorkspace`), the assistant's name and `t()` for the locale.

## Conventions

- Every word comes from `src/core/owner/i18n/messages.ts` through `t(locale, key)`. Escape with `esc()`.
- Every value on a page is isolated for right-to-left (`<bdi>`, `show.*` helpers); numbers and dates go through
  `show` so each language formats its own.
- Colours, sizes and motion come from tokens. A state colour needs a state-named class.
- A page never paints its own notice: use `flashBanner`.
- Staff and accountants see fewer controls than the owner: pass the viewer and gate both the control and the route.

## Traps

- About ninety tests read this folder's source as text. They read `webAppSource()` (`tests/web-app-source.ts`), and
  many quote markup exactly. Change markup and you change tests.
- CSS comments and class names are served and scanned for banned words ("AI", "token", "stack" and others).
- `tests/parity/phase5-motion.test.ts` fails on a moving CSS rule that no real page draws.
- Old addresses stay alive through `movedPage(...)`; do not delete a route people may have bookmarked.

## Read next

- Up: the map of the code, [`AGENTS.md`](../../AGENTS.md); the rules for every session, [`CLAUDE.md`](../CLAUDE.md)
- Rules, How pages are built and behave: [`docs/team/rules/pages.md`](../../docs/team/rules/pages.md)
- Rules, Inbox and conversations: [`docs/team/rules/inbox.md`](../../docs/team/rules/inbox.md)
- Rules, Settings: [`docs/team/rules/settings.md`](../../docs/team/rules/settings.md)
