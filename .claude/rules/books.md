---
paths:
  - "src/books/**"
  - "src/core/books/**"
  - "src/db/books*.ts"
  - "src/api/web/books*.ts"
---

# Books

The accounting side: invoices, credit notes, payments, spending, bank matching, reports, year-end.

Books is spread over four places on purpose:

| What | Where |
|---|---|
| Rules and arithmetic: country packs, statements, trial balance, invoice wording, exports | `src/core/books/` (pure) |
| Queries | `src/db/books*.ts` |
| Pages and routes | `src/api/web/books*.ts`, `src/api/web/routesBooks.ts` |
| Connectors to other ledgers (read in, write back) | this folder, `src/books/` |

- Country packs are Morocco, the United Kingdom and the United States. Tax, numbering and report names differ per
  pack; nothing may assume one country.
- A posted entry is never edited; it can only be reversed. An invoice is corrected by a credit note.
- An accountant role reads Books and cannot post.
- Exact decimals only (`docs/architecture/A1-EXACT-MONEY.md`); one currency per workspace.
- Books is switched on per workspace. With it off, `/app/books` is not found.
- No claim about a named vendor's compliance or quality goes in this public repository (`CLAUDE.md` §2).

## Read next

- Up: the map of the code, [`AGENTS.md`](../../AGENTS.md); the rules for every session, [`CLAUDE.md`](../CLAUDE.md)
- Rules, Books: [`docs/team/rules/books.md`](../../docs/team/rules/books.md)
