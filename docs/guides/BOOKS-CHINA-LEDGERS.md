# Yonyou and Kingdee — the shop's own Chinese ledger in Books

**Status (2026-12-16): built against recorded fakes (rule 202, migration 0291); nothing has met Yonyou or Kingdee.**
Both are switched off for the whole installation until the privacy page names them (§3).

## 1 · What it does

| | Yonyou YonSuite | Kingdee Cloud Galaxy (金蝶云·星空) |
|---|---|---|
| Sign-in | A self-built app (自建应用): AppKey + AppSecret | Third-party system login authorization (第三方系统登录授权): app ID + app secret, for an integration user |
| The shop gives | AppKey, AppSecret, accounting book code | Its address (empty = Kingdee's public gateway `api.kingdee.com/galaxyapi`), data centre ID, integration user, app ID, app secret, book number |
| Read in | Chart of accounts, customers, suppliers, vouchers | The same |
| Write back | Posted entries saved as vouchers (记), unaudited | The same |
| Code | `src/books/connectors/yonyou.ts` | `src/books/connectors/kingdee.ts` |

Shared: `src/books/connectors/chinaLedger.ts` (voucher ↔ Books, the account kind from its code, Nomi's mark).
Settings › Books › Connections draws one section each, only where switched on.

**Nomi needs no developer account with either vendor for this.** Each shop makes the keys in its own system.

## 2 · The shop's steps (what the help will say)

**Kingdee Cloud Galaxy.** The shop's administrator opens 系统管理 › 第三方系统登录授权, creates an authorization for
an integration user who may read the general ledger, customers and suppliers and save vouchers, and copies the app
ID, app secret and data centre ID (账套 ID). A shop on its own server gives its public https address ending
`/K3Cloud`. A server reachable only on a private network cannot be connected.

**Yonyou YonSuite.** The shop's administrator opens the developer centre (开放平台 › 自建应用), creates a self-built
app, grants it the general-ledger voucher and basic-data APIs (vouchers, accounting subjects, customers, suppliers),
and copies the AppKey and AppSecret. The accounting book code (账簿编码) is in the finance settings.

## 3 · The owner's steps before switching on

1. **Confirm the endpoints on a first real shop** (test tenant). Confirmed from public sources: Kingdee's signed
   WebAPI and voucher fields; Yonyou's token call and `addVoucher`. **NOT CONFIRMED:** Yonyou's gateway lookup
   (`apigateway.yonyoucloud.com/open-auth/dataCenter/getGatewayAddress`), `queryVouchers`, the subject, customer and
   supplier list paths, their field names, and the audited status codes `03`/`04` (`YONYOU_API` in `yonyou.ts`).
2. **Read the privacy lines with counsel**: `legal.privacy.books.yonyou` and `legal.privacy.books.kingdee`, in five
   languages (`src/core/owner/i18n/booksChina.ts`). Both name that the system runs in China.
3. **Name them**: in `src/core/legal/recipients.ts` set `named: { key: 'legal.privacy.books.yonyou' }` (and
   `.kingdee`). The privacy page then shows each line.
4. **Switch on**: set `YONYOU_BOOKS=1` and/or `KINGDEE_BOOKS=1` on Railway. Before step 3 the boot refuses them.

Note on data: Nomi's own model provider stays outside China (the DeepSeek decision). Here the shop chose its own
system in China, and its books go there at its request, as with any ledger it connects.

## 4 · Not built

- **Kingdee 云星辰 (jdy, for small businesses)** is a different product with its own API at open.jdy.com; it needs
  an ISV developer account. Not built.
- A Yonyou marketplace listing (ISV app) is optional later; the self-built app needs none.
- Taxes are not read; a voucher made there arrives with no tax code.
