import { ASSISTANT_PAGE_NOW } from './settingsNavigation.js';
import { registerCatalogueRoutes } from './waCatalogueRoutes.js';
import { saveProductClaims } from './productClaims.js';
import { workspaceCurrency } from '../../db/currency.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { withTenantTx } from '../../db/client.js';
import { productArea } from './productArea.js';
import { productReturnHref } from './productNavigation.js';
import {
  productName,
} from './inbox.js';
import {
  loadProductPage,
  loadProductDetail,
  renderProductList,
  renderProductDetail,
  renderProductMissing,
  businessKind,
  renderAddForm,
  updateProduct,
  removeProductName,
  removeProductTier,
  renderPhotoRefusal,
  type PhotoRefusal,
  PRODUCT_EDIT_GROUPS,
  productEditGroup,
  type ProductEditField,
  addMethodOf,
} from './products.js';
import { addOneProduct } from './productAddOne.js';
import {
  startPasteImport,
  startPhotoImport,
  loadReviewModel,
  saveReview,
  confirmWithFloors,
  rereadImport,
  dropStagedImport,
  stagedFlash,
  renderImportReview,
  renderFloors,
  openImportOf,
  importPhoto,
  notFoundImport,
  MAX_PHOTOS,
  type PhotoIn,
  importedProducts,
  renderAskAboutThree,
  extractRefused,
} from './importFlow.js';
import { looksLikeXlsx, xlsxRows, rowsAsCsv } from '../../net/xlsx.js';
import { startStoreImport, startTableImport, looksLikeTable, applyColumns, mappingFrom, renderColumns, type StoreFormRefusal, type ShopifyFormProps } from './storeImport.js';
import { readStoreAddress } from '../../core/onboard/storeAddress.js';
import { shopifyTransport, storefrontLocked } from '../../net/shopifyAdmin.js';
import { startShopifyImport } from '../../db/shopifyImport.js';
import { publicFetcher } from '../../net/publicFetch.js';
import { parseTable } from '../../core/onboard/csvTable.js';
import {
  HS_BASE,
  KEPT_HOME,
  loadQuestion,
  submitAnswer,
  skipAnswer,
  questionOf,
  renderQuestion,
} from './howYouSell.js';
import { isKeptElsewhere, type Question } from '../../core/owner/howYouSell.js';
import { pricesGoToOwner, setPricesGoToOwner } from '../../db/selling.js';
import {
  loadPriceRules,
  savePriceRules,
  renderPriceRules,
  saveShopRule,
  saveShopProductRule,
  PRICES_PATH,
  saveVolumeDiscount,
  archiveVolumeDiscount,
} from './priceRules.js';
import { recordSpendAlone } from '../../db/usage.js';
import {
  loadSamples,
  saveSamplePolicy,
  loadTerms,
  saveTerms,
  sellingTermsSections,
  sellingAnswers,
  SELLING_PAGE,
} from './settings.js';
import { validateTradeTerms } from '../../core/commerce/terms.js';
import { validateSamplePolicy } from '../../core/commerce/samples.js';
import { loadFactory, renderBusinessScreen, loadBusinessMenu } from './factory.js';
import { saveProductPhoto, removeProductPhoto } from '../../db/productPhotos.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { type FlashPart } from './flash.js';
import { type OwnerSession } from './session.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, exportSettingsShown } from './say.js';
import {
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerProductsRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    CHECKS,
    UUID,
    authed,
    businessOffer,
    checkFirst,
    facts,
    flashTo,
    keptFrom,
    localeOf,
    movedPage,
    ownerOnly,
    ownerPage,
    page,
    personOf,
    productFrom,
    productNameOf,
    productWordsOf,
    sellingBody,
    sentBack,
    sessionOf,
    takeFlash,
    whatsappConfigured,
  } = kit;

    const productBack = (id: string, from?: string): string => `/app/products/${encodeURIComponent(id)}`
    + (from === undefined ? '' : `?from=${encodeURIComponent(productReturnHref(from))}`);
  const productQueryFrom = (req: FastifyRequest): string | undefined => {
    const from = (req.query as {from?:unknown}).from;
    return typeof from === 'string' ? productReturnHref(from) : undefined;
  };
  // ── M9.5 Product Knowledge Center: view over the existing catalog + teach ──
  app.get('/app/products', authed('products', async (s, req, locale, reply) => {
    // D2 — the import redirects here with what it did; the page dropped it.
    const flash = takeFlash(req, reply);
    // K6 — just after a list was added: ask about three of its products in Practice.
    const imported = (req.query as { import?: unknown }).import;
    const ask = typeof imported === 'string'
      ? renderAskAboutThree(locale, imported, (await importedProducts(deps.db, s.businessId, imported)).length) : '';
    const query = req.query as {q?:unknown;page?:unknown};
    const catalogue = await loadProductPage(deps.db, s.businessId, {
      ...(typeof query.q === 'string' ? {q:query.q} : {}),
      ...(typeof query.page === 'string' && /^\d+$/.test(query.page) ? {page:Number(query.page)} : {}),
    });
    const search = new URLSearchParams(); if(catalogue.q)search.set('q',catalogue.q); if(catalogue.page>1)search.set('page',String(catalogue.page));
    const returnHref = '/app/products'+(search.size?'?'+search:'');
    return productArea(renderProductList(catalogue.items, locale, flash, personOf(s),
      await businessKind(deps.db, s.businessId), {page:catalogue,returnHref}) + ask, locale, 'all', personOf(s));
  }));
  registerCatalogueRoutes(app,deps,{authed:render=>authed('products',render),owner:(req,reply)=>ownerOnly(req,reply,'price_rules','/app/products/whatsapp'),
    viewer:personOf,flash:flashTo,takeFlash,locale:localeOf,page:(req,draw)=>page(req,{active:'products',...draw})});
  app.get('/app/products/add', authed('products', async (s, req, locale, reply) =>
    productArea(renderAddForm(locale, personOf(s), await workspaceCurrency(deps.db, s.businessId),
      await openImportOf(deps.db, s.businessId), takeFlash(req, reply), await pricesGoToOwner(deps.db, s.businessId),
      deps.pdfReadable === true, null, new Date(), addMethodOf((req.query as { method?: string } | undefined)?.method)), locale, 'add', personOf(s))));
  /** K5 — "prices go to me", on or off. Money is the owner's (rule 11). */
  app.post('/app/products/prices-to-me', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products/add');
    if (!s) return reply;
    const on = String(((req.body ?? {}) as Record<string, string | undefined>)['on'] ?? '') === '1';
    facts.evict(s.businessId);   // D — it completes Setup's products step
    await setPricesGoToOwner(deps.db, s.businessId, personOf(s).id, on);
    // D13 — the switch lives on the Prices page; Add products keeps its copy for a business with no list.
    const from = String(((req.body ?? {}) as Record<string, string | undefined>)['from'] ?? '');
    return flashTo(reply, from === 'prices' ? `${PRICES_PATH}#prices-to-me` : '/app/products/add', on ? 'product.pricesToMe.flash.on' : 'product.pricesToMe.flash.off');
  });
  app.get('/app/products/:id', authed('products', async (s, req, locale, reply) => {
    const id = (req.params as { id: string }).id;
    const d = await loadProductDetail(deps.db, s.businessId, id);
    // The warmth run, phase 9 (w4-products-knowledge-16) — a product that is not here answers 404, as its knowledge page does.
    if (!d) { reply.code(404); return productArea(renderProductMissing(locale), locale, 'all', personOf(s)); }
    return productArea(renderProductDetail(d, locale, takeFlash(req, reply), {}, {}, personOf(s), new Date(),
      {...(productQueryFrom(req) === undefined ? {} : {returnHref:productQueryFrom(req)!})}), locale, 'all', personOf(s));
  }));
  /**
   * K1 — a pasted list becomes an import that is KEPT (0094): the owner lands on
   * its review, and every visit shows it as she left it. An empty paste goes
   * back to the add page; nothing is kept for it.
   */
  app.post('/app/products/add/review', async (req, reply) => {
    // Phase 4 — prices are the owner's (CC-07): a catalogue import sets them.
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const text = String((req.body as { text?: string } | undefined)?.text ?? '');
    // Phase 9 (V1-007) — an empty box says so; it reloaded and said nothing.
    if (!text.trim()) return flashTo(reply, '/app/products/add', 'product.add.empty');
    // K8 — a pasted table (a store's export, spreadsheet rows) is mapped by its columns first.
    if (looksLikeTable(text)) {
      const table = await startTableImport(deps.db, s.businessId, personOf(s).id, text);
      if (table.ok) return reply.redirect(`/app/products/import/${table.id}/columns`, 303);
    }
    const id = await startPasteImport(deps.db, s.businessId, personOf(s).id, text);
    // Phase 9 (V1-321) — a paste with no line that could be a product says so; it reloaded and said nothing.
    return id ? reply.redirect(`/app/products/import/${id}`, 303) : flashTo(reply, '/app/products/add', 'product.add.nothingRead');
  });
  /**
   * Phase 6 — a form on the add page that came to nothing: the add page again,
   * with the reason under that form and the address as typed. It was a page of
   * its own that lost what she typed (the audit's two separate refusal pages).
   */
  const addAgain = async (req: FastifyRequest, reply: FastifyReply, s: OwnerSession,
    refused: { readonly photo: string; readonly hand?: string | null } | { readonly store: StoreFormRefusal } | { readonly shopify: ShopifyFormProps }) => {
    const locale = localeOf(req);
    return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'product.teach'), active: 'products',
      bodyHtml: productArea(renderAddForm(locale, personOf(s), await workspaceCurrency(deps.db, s.businessId),
        await openImportOf(deps.db, s.businessId), null, await pricesGoToOwner(deps.db, s.businessId), deps.pdfReadable === true, refused), locale, 'add', personOf(s)),
    }));
  };
  /** Jury fix G1 — one product typed in by the owner (productAddOne.ts): it opens on its own page once added. */
  app.post('/app/products/add/one', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products/add');
    if (!s) return reply;
    const locale = localeOf(req);
    const f: Record<string, string> = {};
    let photo: Buffer | null = null;
    try {
      for await (const part of req.parts({ limits: { files: 1, parts: 8 } })) {
        if (part.type === 'field') f[part.fieldname] = String(part.value ?? '');
        else if (part.fieldname === 'photo') photo = await part.toBuffer();
        // A file under any other name is read off and dropped: a stream left unread stalls the request for ever.
        else part.file.resume();
      }
    } catch {
      photo = null;   // a photo too large or cut short: the product is still added, and the flash says the photo is not
    }
    const draft = { name: f['name'] ?? '', price: f['price'] ?? '', options: f['options'] ?? '', customerNames: f['customerNames'] ?? '' };
    facts.evict(s.businessId);   // D — a first product is a setup step done
    const out = await addOneProduct(deps.db, s.businessId, personOf(s).id, { ...draft, photo });
    if (out.ok) {
      const parts: FlashPart[] = [{ key: 'juryG.add.flash.added', params: { product: draft.name.trim() } }];
      if (out.photo === 'refused') parts.push({ key: 'product.photo.flash.not_a_photo' });
      return flashTo(reply, `/app/products/${encodeURIComponent(out.id)}`, parts);
    }
    if ('exists' in out && out.exists) return flashTo(reply, `/app/products/${encodeURIComponent(out.exists)}`, 'juryG.add.flash.exists');
    const error = 'error' in out ? out.error : 'name';
    return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'product.teach'), active: 'products',
      bodyHtml: productArea(renderAddForm(locale, personOf(s), await workspaceCurrency(deps.db, s.businessId),
        await openImportOf(deps.db, s.businessId), 'options' in out ? { text: t(locale, 'product.edit.error.no_name'), bad: true } : null,
        await pricesGoToOwner(deps.db, s.businessId), deps.pdfReadable === true, null, new Date(), null,
        { ...draft, ...('options' in out ? {} : { error }) }), locale, 'add', personOf(s)),
    }));
  });
  /** K8 — her store's address: its public product list, read into a kept import. */
  app.post('/app/products/add/store', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const out = await startStoreImport(deps.db, s.businessId, personOf(s).id, deps.storeFetcher ?? publicFetcher,
      { address: String(b['address'] ?? ''), currencyConfirmed: b['currency'] === 'on' });
    if (!out.ok) {
      // Block 4.4 — no public list may be a store closed by a password: asked with no credential and no redirect
      // followed; then the page opens the Shopify way in, the address kept.
      const probe = deps.shopifyTransport ?? (deps.storeFetcher ? null : shopifyTransport);
      const at = out.reason === 'no_feed' && probe ? readStoreAddress(String(b['address'] ?? '')) : null;
      const reason = at?.ok && probe && await storefrontLocked(at.origin, probe) ? 'password_protected' as const : out.reason;
      return addAgain(req, reply, s, { store: { form: 'store', reason, ...(out.stated ? { stated: out.stated } : {}), address: String(b['address'] ?? ''), currencyConfirmed: b['currency'] === 'on' } });
    }
    return reply.redirect(`/app/products/import/${out.id}`, 303);
  });
  /**
   * Block 4.4 — a password-protected Shopify store, read with the owner's own app: the token, or the Client ID and
   * secret (src/db/shopifyImport.ts), into the same kept review. The credentials are read from this request only:
   * never kept, logged, put in an address or sent back — a refusal redraws the add page with the address alone.
   */
  app.post('/app/products/add/shopify', { logLevel: 'warn' }, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const b = (req.body ?? {}) as Record<string, unknown>;
    const out = await startShopifyImport(deps.db, s.businessId, personOf(s).id, b, deps.shopifyTransport ?? shopifyTransport);
    if (!out.ok) return addAgain(req, reply, s, { shopify: { form: out.form, currencyConfirmed: b['currency'] === 'on' } });
    return reply.redirect(`/app/products/import/${out.id}`, 303);
  });
  /** K8 — a file her store exported (or any table): its columns first, then the review. */
  app.post('/app/products/add/file', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const refuse = () => addAgain(req, reply, s, { store: { form: 'file', reason: 'not_a_table' } });
    let text = '';
    try {
      const file = await req.file();
      if (!file) return refuse();
      const bytes = await file.toBuffer();
      // EXT — an Excel workbook is read as the table it is; its first sheet, as CSV.
      if (looksLikeXlsx(bytes)) {
        const rows = xlsxRows(bytes);
        if (!rows) return refuse();
        text = rowsAsCsv(rows);
      } else {
        text = bytes.toString('utf8');
      }
    } catch {
      return refuse();
    }
    const out = await startTableImport(deps.db, s.businessId, personOf(s).id, text);
    if (!out.ok) return refuse();
    return reply.redirect(`/app/products/import/${out.id}/columns`, 303);
  });
  /**
   * M37 + K1 — she photographs the printed list instead of typing it: up to
   * ten photos, one per page, and one question first — printed or handwritten.
   * Each photo is read to TEXT; the same parser makes the rows; the photos are
   * kept beside them on the review (K3: a product added from one points at it).
   *
   * MULTIPART LIMITS: this route raises the file count to MAX_PHOTOS; the size
   * of each stays the registration's 8 MB.
   */
  /**
   * Phase 2d (0152) — the product's photo, which the owner can then send in a chat: kept on the product's page,
   * owner only (the catalogue is the owner's, Phase 4). One file, read whole; what it is comes from its own bytes.
   */
  app.post('/app/products/:id/photo', async (req, reply) => {
    const id = (req.params as { id: string }).id;
    let back = productBack(id, productFrom(req));
    const s = await ownerOnly(req, reply, 'price_rules', back);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(id)) return reply.redirect('/app/products');
    let bytes: Buffer | null = null;
    try {
      for await (const part of req.parts({ limits: { files: 1, parts: 3 } })) {
        if (part.type === 'field' && part.fieldname === 'from' && typeof part.value === 'string') back = productBack(id, part.value);
        if (part.type === 'file') {
          const got = await part.toBuffer();
          if (part.fieldname === 'photo') bytes = got;
        }
      }
    } catch (err) {
      const code = (err as { code?: unknown } | null)?.code;
      return flashTo(reply, `${back}#photo`, code === 'FST_REQ_FILE_TOO_LARGE' ? 'product.photo.flash.too_large' : 'product.photo.flash.failed');
    }
    if (!bytes) return flashTo(reply, `${back}#photo`, 'product.photo.flash.empty');
    const photo = bytes;
    const r = await withTenantTx(deps.db, bid.value, (tx) => saveProductPhoto(tx, bid.value, id, photo));
    if (r.outcome === 'not_found') return reply.redirect('/app/products');
    return flashTo(reply, `${back}#photo`, `product.photo.flash.${r.outcome}` as MessageKey);
  });

  app.post('/app/products/:id/photo/remove', async (req, reply) => {
    const id = (req.params as { id: string }).id;
    const back = productBack(id, productFrom(req));
    const s = await ownerOnly(req, reply, 'price_rules', back);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(id)) return reply.redirect('/app/products');
    const removed = await withTenantTx(deps.db, bid.value, (tx) => removeProductPhoto(tx, id));
    return flashTo(reply, `${back}#photo`, removed ? 'product.photo.flash.removed' : 'product.photo.flash.failed');
  });

  app.post('/app/products/add/photo', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const locale = localeOf(req);
    const photos: PhotoIn[] = [];
    let hand: string | null = null;
    // Phase 9 (new-07) — sent back with the answer to "printed or handwritten?" still chosen.
    const refuse = (reason: PhotoRefusal, photo?: number, left?: number) =>
      addAgain(req, reply, s, { photo: renderPhotoRefusal(reason, locale, photo, left), hand });

    try {
      // Ten files, and the one question beside them: files and parts raised
      // together, or the registration's 6 parts would cut a ten-photo list short.
      for await (const part of req.parts({ limits: { files: MAX_PHOTOS, parts: MAX_PHOTOS + 4 } })) {
        if (part.type === 'field') {
          if (part.fieldname === 'hand') hand = String(part.value);
          continue;
        }
        const mt = part.mimetype;
        const bytes = await part.toBuffer();
        // An empty file box sends a part with no bytes: not a photo, not an error.
        if (bytes.length === 0) continue;
        // EXT — a PDF price list is a page too: its own bytes must say so, not only its label.
        if (mt === 'application/pdf' && bytes.subarray(0, 5).toString('latin1') === '%PDF-') {
          // Only where the model provider reads documents: this installation's custom
          // provider answered a PDF with nothing (EXT's live check), so it is said, not tried.
          if (!deps.pdfReadable) return refuse('pdf_unreadable');
          photos.push({ bytes, mediaType: mt }); continue;
        }
        if (mt !== 'image/jpeg' && mt !== 'image/png' && mt !== 'image/webp') return refuse('not_a_photo');
        photos.push({ bytes, mediaType: mt });
      }
    } catch (err) {
      // G16 — each failure is named for what it is: only the size limit is
      // "too large", only the count limit is "too many".
      const code = (err as { code?: unknown } | null)?.code;
      return refuse(code === 'FST_REQ_FILE_TOO_LARGE' ? 'too_large'
        : code === 'FST_FILES_LIMIT' || code === 'FST_PARTS_LIMIT' ? 'too_many' : 'upload_failed');
    }
    if (photos.length === 0 && hand !== 'handwritten') return refuse(hand === null ? 'hand_unanswered' : 'upload_failed');

    const out = await startPhotoImport(deps.db, s.businessId, personOf(s).id, {
      transcriber: deps.pageTranscriber,
      // G3 — the reader is asked once per photo, so each spend is one photo read.
      spent: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false, photoReads: 1 }),
    }, { hand, photos });
    if (!out.ok) return refuse(out.reason, out.photo, out.left);
    return reply.redirect(`/app/products/import/${out.id}`, 303);
  });

  /** K1 — the review of one import, as she left it. */
  app.get('/app/products/import/:importId', ownerPage('price_rules', 'products', '/app/products', async (s, req, reply, locale) => {
    const m = await loadReviewModel(deps.db, s.businessId, (req.params as { importId: string }).importId);
    // w4-products-knowledge-16 — a list that is not here is not "already added": its own words, and 404.
    if (!m) { reply.code(404); return productArea(notFoundImport(locale), locale, 'add', personOf(s)); }
    // K8 — a table whose columns are not mapped yet shows its columns first.
    const table = m.imp.kind === 'file' && m.imp.rows.length === 0 && m.imp.state === 'open' ? parseTable(m.imp.sourceText ?? '') : null;
    if (table) return productArea(renderColumns(locale, m.imp.id, table, m.imp.currency, null), locale, 'add', personOf(s));
    return productArea(renderImportReview(m, locale, { flash: takeFlash(req, reply), blockers: [], canExtract: Boolean(deps.catalogExtractor) }), locale, 'add', personOf(s));
  }));
  app.get('/app/products/import/:importId/columns', ownerPage('price_rules', 'products', '/app/products', async (s, req, _reply, locale) => {
    const m = await loadReviewModel(deps.db, s.businessId, (req.params as { importId: string }).importId);
    const table = m && m.imp.kind === 'file' && m.imp.state === 'open' ? parseTable(m.imp.sourceText ?? '') : null;
    if (!m || !table) return productArea(notFoundImport(locale), locale, 'add', personOf(s));
    return productArea(renderColumns(locale, m.imp.id, table, m.imp.currency, null), locale, 'add', personOf(s));
  }));
  app.post('/app/products/import/:importId/columns', async (req, reply) => {
    const id = (req.params as { importId: string }).importId;
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const out = await applyColumns(deps.db, s.businessId, id, b);
    if (out.ok) return reply.redirect(`/app/products/import/${encodeURIComponent(id)}`);
    if (out.problem === 'gone') return reply.redirect('/app/products/add');
    const m = await loadReviewModel(deps.db, s.businessId, id);
    const table = m ? parseTable(m.imp.sourceText ?? '') : null;
    if (!m || !table) return reply.redirect('/app/products/add');
    return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'import.columns.title'), active: 'products',
      bodyHtml: productArea(renderColumns(locale, m.imp.id, table, m.imp.currency, out.problem, mappingFrom(b, table)), locale, 'add', personOf(s)),
    }));
  });
  /**
   * EXT — the lines that were not products, read again by the model extractor
   * at the owner's asking. What she had ticked or changed is saved first, so
   * the closer reading never costs her the review she was in.
   */
  app.post('/app/products/import/:importId/extract', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const id = (req.params as { importId: string }).importId;
    const to = `/app/products/import/${encodeURIComponent(id)}`;
    const b = { ...((req.body ?? {}) as Readonly<Record<string, string | undefined>>), next: 'save' };
    const saved = await saveReview(deps.db, s.businessId, id, personOf(s).id, b);
    if (saved.kind === 'gone') return reply.redirect('/app/products/add');
    if (saved.kind !== 'saved') return reply.redirect(to);
    const out = await extractRefused(deps.db, s.businessId, id, {
      extractor: deps.catalogExtractor,
      spent: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
    });
    if (out.kind === 'gone') return reply.redirect('/app/products/add');
    if (out.kind === 'read') return flashTo(reply, to, 'import.flash.extracted', { n: out.n });
    return flashTo(reply, to, out.kind === 'allowance_used' ? 'import.flash.extractAllowance'
      : out.kind === 'none' ? 'import.flash.extractNone' : 'import.flash.extractFailed');
  });

  app.post('/app/products/import/:importId/save', async (req, reply) => {
    const id = (req.params as { importId: string }).importId;
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    facts.evict(s.businessId);   // D — products with prices are a setup step
    const out = await saveReview(deps.db, s.businessId, id, personOf(s).id, b);
    switch (out.kind) {
      case 'gone': return reply.redirect('/app/products/add');
      case 'saved': return reply.redirect(`/app/products/import/${encodeURIComponent(id)}`);
      case 'floors': return reply.redirect(`/app/products/import/${encodeURIComponent(id)}/floors`);
      case 'added': return flashTo(reply, `/app/products?import=${encodeURIComponent(id)}`, stagedFlash(out.result));
      case 'currency_changed':
      case 'review': {
        const m = await loadReviewModel(deps.db, s.businessId, id);
        if (!m) return reply.redirect('/app/products/add');
        return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
          title: t(locale, 'import.title'), active: 'products',
          bodyHtml: productArea(out.kind === 'review'
            ? renderImportReview(m, locale, { errors: out.errors, blockers: out.blockers, discountError: out.discountError, typed: out.typed })
            : renderImportReview(m, locale), locale, 'add', personOf(s)),
        }));
      }
    }
  });
  /** K2 — the floors the discount gives, each with its own tick. */
  app.get('/app/products/import/:importId/floors', ownerPage('price_rules', 'products', '/app/products', async (s, req, _reply, locale) => {
    const m = await loadReviewModel(deps.db, s.businessId, (req.params as { importId: string }).importId);
    if (!m) return productArea(notFoundImport(locale), locale, 'add', personOf(s));
    if (m.imp.state !== 'open' || m.imp.discountPct === null) return productArea(renderImportReview(m, locale), locale, 'add', personOf(s));
    return productArea(renderFloors(m, locale), locale, 'add', personOf(s));
  }));
  app.post('/app/products/import/:importId/confirm', async (req, reply) => {
    const id = (req.params as { importId: string }).importId;
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const locale = localeOf(req);
    facts.evict(s.businessId);
    const out = await confirmWithFloors(deps.db, s.businessId, id, personOf(s).id, (req.body ?? {}) as Record<string, string | undefined>);
    if (out.kind === 'added') return flashTo(reply, `/app/products?import=${encodeURIComponent(id)}`, stagedFlash(out.result));
    if (out.kind === 'gone') return reply.redirect('/app/products/add');
    const m = await loadReviewModel(deps.db, s.businessId, id);
    if (!m) return reply.redirect('/app/products/add');
    return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'import.title'), active: 'products',
      bodyHtml: productArea(renderImportReview(m, locale, out.kind === 'review' ? { blockers: out.blockers } : {}), locale, 'add', personOf(s)),
    }));
  });
  app.post('/app/products/import/:importId/reread', async (req, reply) => {
    const id = (req.params as { importId: string }).importId;
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const r = await rereadImport(deps.db, s.businessId, id, (req.body ?? {}) as Record<string, string | undefined>);
    return reply.redirect(r === 'ok' ? `/app/products/import/${encodeURIComponent(id)}` : '/app/products/add');
  });
  app.post('/app/products/import/:importId/drop', async (req, reply) => {
    const id = (req.params as { importId: string }).importId;
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    await dropStagedImport(deps.db, s.businessId, id);
    return flashTo(reply, '/app/products/add', 'import.flash.dropped');
  });
  /**
   * K1 · K3 — a photo of her list, for the review and for the product it
   * added. Owner-only, like the list itself (a price list is money); never
   * cached by a shared cache, never sent on as a referrer.
   */
  app.get('/app/products/import/:importId/photo/:n', async (req, reply) => {
    const { importId: id, n } = req.params as { importId: string; n: string };
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const photo = await importPhoto(deps.db, s.businessId, id, Number(n));
    if (!photo) return reply.code(404).send();
    return reply.header('cache-control', 'private, max-age=3600').header('referrer-policy', 'no-referrer')
      .header('x-content-type-options', 'nosniff').type(photo.mediaType).send(photo.bytes);
  });

  // M29 — the owner edits her own product. Archive-never-erase: "stop offering
  // this" is is_active=false, and every changed field is audited old → new.
  // Phase 9 (V1-313) — one name customers use, taken off; the owner's, as the product's other facts are.
  // Jury fix D7c (SELLER-M7, 0252) — what is true of this product: the owner's ticks, for this product alone.
  app.post('/app/products/:id/claims', async (req, reply) => {
    const id = (req.params as { id: string }).id;
    const back = productBack(id, productFrom(req));
    const s = await ownerOnly(req, reply, 'price_rules', back);
    if (!s) return reply;
    // One box per claim, named by it (`claim:<kind>:<key>`): a form posts each ticked one.
    const ticked = Object.keys((req.body ?? {}) as Record<string, unknown>).filter((k) => k.startsWith('claim:')).map((k) => k.slice(6));
    const out = await saveProductClaims(deps.db, s.businessId, id, ticked);
    return flashTo(reply, out === 'saved' ? `${back}#claims` : '/app/products', out === 'saved' ? 'd7c.flash.saved' : 'd7c.flash.gone');
  });

  app.post('/app/products/:id/names/remove', async (req, reply) => {
    const id = (req.params as { id: string }).id;
    const back = productBack(id, productFrom(req));
    const s = await ownerOnly(req, reply, 'price_rules', back);
    if (!s) return reply;
    const alias = String(((req.body ?? {}) as Record<string, string | undefined>)['alias'] ?? '');
    const ok = await removeProductName(deps.db, s.businessId, id, personOf(s).id, alias);
    facts.evict(s.businessId);   // 2026-10-14 — a name taken off can leave a product with none in a served script
    return flashTo(reply, `${back}#names`, ok ? 'product.alias.removed' : 'product.alias.notRemoved');
  });

  // 0224 (Block 1 #6) — one larger-order price, taken off; the owner's, as every price is.
  app.post('/app/products/:id/tiers/remove', async (req, reply) => {
    const id = (req.params as { id: string }).id;
    const back = productBack(id, productFrom(req));
    const s = await ownerOnly(req, reply, 'price_rules', back);
    if (!s) return reply;
    const minQty = String(((req.body ?? {}) as Record<string, string | undefined>)['minQty'] ?? '');
    const ok = await removeProductTier(deps.db, s.businessId, id, personOf(s).id, minQty);
    facts.evict(s.businessId);
    return flashTo(reply, `${back}#prices`, ok ? 'product.tier.removed' : 'product.tier.notRemoved');
  });

  app.post('/app/products/:id/edit', async (req, reply) => {
    // Phase 4 — a product's price, MOQ and whether it is offered are money.
    const id = (req.params as { id: string }).id;
    const back = productBack(id, productFrom(req));
    const s = await ownerOnly(req, reply, 'price_rules', back);
    if (!s) return reply;
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    facts.evict(s.businessId);   // D — a first price is a setup step done
    // The warmth run, phase 9 (V1-305) — the larger orders' prices, one box each ("tier:2000").
    // F26 (Block 4) — the page edits a product in groups, each its own form: a group's form changes only
    // the fields it drew (`group=details|pricing`), and every field it did not draw stays as it is — an
    // absent box is "not on this form", not "off". A post with no group (an older page) is read as before.
    const group = productEditGroup(b['group']);
    const drew = (f: ProductEditField): boolean => group === null || (PRODUCT_EDIT_GROUPS[group] as readonly ProductEditField[]).includes(f);
    const tiers = !drew('tiers') ? {} : Object.fromEntries(Object.entries(b).filter(([k]) => /^tier:\d+$/.test(k)).map(([k, v]) => [k.slice('tier:'.length), String(v ?? '')]));
    const field = (f: ProductEditField): string | null => (drew(f) ? b[f] ?? null : null);
    const edit = {
      tiers: Object.keys(tiers).length ? tiers : null,
      price: field('price'),
      moq: field('moq'),
      unit: field('unit'),
      ...(drew('isActive') ? { isActive: b['isActive'] === 'on' } : {}),
      name: field('name'),
      nameZh: field('nameZh'),
      customerNames: field('customerNames'),
      leadTime: field('leadTime'),
      options: field('options'),
    };
    // 0230 — a price moved: before it goes live, the saved cases about this product run against it, when there are any.
    if (/^[0-9a-f-]{36}$/i.test(id) && (edit.price !== null || Object.keys(tiers).length > 0)) {
      const label = String(b['name'] ?? '').trim().slice(0, 200) || (await productNameOf(s, id)) || id.slice(0, 8);
      const staged = await checkFirst(s, { kind: 'price', productId: id, edit }, label, await productWordsOf(s, id));
      if (staged) return flashTo(reply, `${CHECKS}/${staged}`, 'cases.flash.started', { n: 0 });
    }
    const r = await updateProduct(deps.db, s.businessId, id, personOf(s).id, edit);
    const locale = localeOf(req);
    if (!r.ok) {
      const d = await loadProductDetail(deps.db, s.businessId, id);
      // The warmth run, phase 9 (w4-products-knowledge-17) — the page sent back is the
      // product's own page: its name is the tab's, as when it is opened (V1-320).
      if (!d) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'product.notFound'), active: 'products', bodyHtml: productArea(renderProductMissing(locale), locale, 'all', personOf(s)),
      }));
      return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
        title: productName(locale, d) ?? d.name, active: 'products',
        bodyHtml: productArea(renderProductDetail(d, locale, null, r.errors, drew('isActive') ? {...b,isActive:b['isActive']??''} : {...b}, personOf(s), new Date(),
          {...(productFrom(req) === undefined ? {} : {returnHref:productFrom(req)!})}), locale, 'all', personOf(s)),
      }));
    }
    return flashTo(reply, back,
      r.changed.length ? 'product.edit.flash.saved' : 'product.edit.flash.unchanged');
  });

  // ── HS (0096) How you sell: one question a page, every line ticked ────────
  // Money and going live are the owner's (rule 11): every route is `price_rules`.
  // Phase 9 — the tab says "How you sell", like its heading and its questions' pages.
  app.get('/app/assistant/selling', async (req, reply) => {
    const s = sessionOf(req);if(!s)return reply.redirect('/login');
    const locale = localeOf(req);
    if(!personOf(s).isOwner){const view=await loadFactory(deps.db,s.businessId,whatsappConfigured,await businessOffer(s.businessId),{rehearse:false});const menu=await loadBusinessMenu(deps.db,s.businessId,false);return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'hs.title'),active:'settings',bodyHtml:renderBusinessScreen('how',{...view,menu},locale,takeFlash(req,reply),personOf(s))
      // Rule 104 — the terms and the sample policy as they are stated, for someone who may read and not change them.
      +(exportSettingsShown()?sellingTermsSections(await loadTerms(deps.db,s.businessId),await loadSamples(deps.db,s.businessId),locale,personOf(s)):'')}));}
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'hs.title'), active: 'factory', bodyHtml: await sellingBody(s, locale, takeFlash(req, reply)),
    }));
  });
  /**
   * Rule 104 — the one Save of the terms and the sample policy (the owner's: price rules). Both answers are validated
   * first, as their own saves validate them; then each that says something new is stated with its own save
   * (`saveTerms`, `saveSamplePolicy`: both INSERT). A refusal returns the page with everything typed kept.
   */
  app.post(SELLING_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', SELLING_PAGE);
    if (!s) return reply;
    if (!exportSettingsShown()) return reply.redirect(SELLING_PAGE);
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const now = new Date();
    const samplesNow = await loadSamples(deps.db, s.businessId);
    const answers = sellingAnswers(await loadTerms(deps.db, s.businessId), samplesNow, b);
    const terms = answers.terms ? validateTradeTerms({ payment: answers.terms.payment, incoterm: answers.terms.incoterm || null, now }) : null;
    const samples = answers.samples && samplesNow.currency
      ? validateSamplePolicy({ price: answers.samples.price, creditedOnFirstOrder: answers.samples.credited, currency: samplesNow.currency, now }) : null;
    const refused = terms && !terms.ok ? `terms.flash.${terms.error}` : samples && !samples.ok ? `samples.flash.${samples.error}` : null;
    if (refused) {
      const kept = keptFrom(locale, refused, b);
      if (kept) return sentBack(req, reply, 'settings', await sellingBody(s, locale, null, kept));
      return flashTo(reply, SELLING_PAGE, refused as MessageKey);
    }
    if (answers.terms) {
      const r = await saveTerms(deps.db, s.businessId, { payment: answers.terms.payment, incoterm: answers.terms.incoterm || null, actor: personOf(s).id, now });
      if (r.code !== 'saved') return flashTo(reply, `${SELLING_PAGE}#terms`, `terms.flash.${r.code}` as MessageKey);
    }
    if (answers.samples) {
      const r = await saveSamplePolicy(deps.db, s.businessId, { price: answers.samples.price, credited: answers.samples.credited, now });
      if (r.code !== 'saved') return flashTo(reply, `${SELLING_PAGE}#samples`, `samples.flash.${r.code}` as MessageKey);
    }
    return flashTo(reply, SELLING_PAGE, 'ws.flash.saved');
  });
  const hsQuestion = (req: FastifyRequest): Question | null => questionOf(String((req.params as { q?: string }).q ?? ''));
  const hsPageQuestion = (req: FastifyRequest): Question | null => questionOf(String((req.params as { q?: string }).q ?? '').replaceAll('-','_'));
  app.get('/app/assistant/selling/:q', async (req, reply) => {
    const q = hsPageQuestion(req);
    const s = await ownerOnly(req, reply, 'price_rules', HS_BASE);
    if (!s) return reply;
    // D8 (S3) — hours, words to avoid and certifications are no longer asked here: their old steps open their home.
    if (q && isKeptElsewhere(q)) return reply.redirect(KEPT_HOME[q]);
    const v = q ? await loadQuestion(deps.db, s.businessId, q) : null;
    if (!v) return reply.redirect(HS_BASE);
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'hs.title'), active: 'factory', bodyHtml: renderQuestion(v, locale, takeFlash(req, reply)) }));
  });
  app.post(`${HS_BASE}/:q`, async (req, reply) => {
    const q = hsQuestion(req);
    const s = await ownerOnly(req, reply, 'price_rules', q ? `${HS_BASE}/${q}` : HS_BASE);
    if (!s) return reply;
    if (!q) return reply.redirect(HS_BASE);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const locale = localeOf(req);
    const r = await submitAnswer(deps.db, s.businessId, q, body, personOf(s).id, locale);
    // Jury fix D16 — a promise (returns, delivery) is answered on Promises and words: an old form's post lands there.
    if (isKeptElsewhere(q) && r.kind !== 'gone') return flashTo(reply, KEPT_HOME[q],
      r.kind === 'invalid' ? 'pr.d16.flash.tooLong' : r.held ? 'hs.flash.savedHeld' : 'hs.flash.saved');
    // D8 — saved at once; an answer the claims guard will hold stays on its page, which says why.
    if (r.kind === 'saved') return r.held ? flashTo(reply, `${HS_BASE}/${q}`, 'hs.flash.savedHeld')
      : flashTo(reply, r.next ? `${HS_BASE}/${r.next}` : HS_BASE, 'hs.flash.saved');
    if (r.kind === 'gone') return reply.redirect(HS_BASE);
    const v = await loadQuestion(deps.db, s.businessId, q);
    return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'hs.title'), active: 'factory', bodyHtml: v ? renderQuestion(v, locale, null, r.errors, body) : '' }));
  });
  // D8 — the separate "check what will be saved" step is gone: an old address opens the question itself.
  app.get('/app/assistant/selling/:q/confirm', async (req, reply) => {
    const q = hsPageQuestion(req);
    const s = await ownerOnly(req, reply, 'price_rules', HS_BASE);
    if (!s) return reply;
    return reply.redirect(q ? `${HS_BASE}/${q}` : HS_BASE);
  });
  app.post(`${HS_BASE}/:q/confirm`, async (req, reply) => {
    const q = hsQuestion(req);
    const s = await ownerOnly(req, reply, 'price_rules', q ? `${HS_BASE}/${q}` : HS_BASE);
    if (!s) return reply;
    return reply.code(303).redirect(q ? `${HS_BASE}/${q}` : HS_BASE);
  });
  app.post(`${HS_BASE}/:q/skip`, async (req, reply) => {
    const q = hsQuestion(req);
    const s = await ownerOnly(req, reply, 'price_rules', q ? `${HS_BASE}/${q}` : HS_BASE);
    if (!s) return reply;
    const r = q ? await skipAnswer(deps.db, s.businessId, q, personOf(s).id) : null;
    if (!r) return reply.redirect(HS_BASE);
    return flashTo(reply, r.next ? `${HS_BASE}/${r.next}` : HS_BASE, 'hs.flash.skipped');
  });

  // ── M29 Price limits: the three questions, reached from My factory ────────
  // G9a — OWNER ONLY as a page: her floor is what a buyer must never learn,
  // and a sales assistant has no need to know it to negotiate inside it.
  // Jury fix D13 (E2) — the one Prices page, in the Assistant area; the old address is a permanent move.
  const pricesPage = (req: FastifyRequest, locale: Locale, bodyHtml: string) =>
    page(req, { title: t(locale, 'prices.d13.title'), active: 'assistant', bodyHtml });
  app.get(PRICES_PATH, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', ASSISTANT_PAGE_NOW);
    if (!s) return reply;
    const locale = localeOf(req);
    const q = req.query as { product?: string };
    return reply.type('text/html; charset=utf-8').send(pricesPage(req, locale, renderPriceRules(
      await loadPriceRules(deps.db, s.businessId), locale,
      takeFlash(req, reply), {},
      typeof q.product === 'string' ? { productId: q.product } : {},
    )));
  });
  app.get('/app/products/price-limits', movedPage(PRICES_PATH));
  const priceLimitsBack = (req: FastifyRequest, volume = false): string => {
    const product = ((req.body ?? {}) as Record<string, unknown>)['productId'];
    const id = typeof product === 'string' && UUID.test(product) ? product : null;
    return PRICES_PATH + (id ? `?product=${encodeURIComponent(id)}` : '')
      + (volume ? '#volume' : id ? `#p-${id}` : '#everything');
  };
  // D13 — a shop's one switch, and the products she brings under it (`align` one, or `align:<id>` each).
  app.post(`${PRICES_PATH}/shop`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', `${PRICES_PATH}#everything`);
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const alignIds = [
      ...(typeof b['align'] === 'string' ? [b['align']] : []),
      ...Object.keys(b).filter((k) => k.startsWith('align:') && b[k] === '1').map((k) => k.slice('align:'.length)),
    ];
    const r = await saveShopRule(deps.db, s.businessId, personOf(s).id, { mode: b['mode'], pct: b['pct'], alignIds });
    if (!r.ok) {
      return reply.code(400).type('text/html; charset=utf-8').send(pricesPage(req, locale, renderPriceRules(
        await loadPriceRules(deps.db, s.businessId), locale, null, {}, {}, {}, {}, { pct: b['pct'] ?? '' })));
    }
    return flashTo(reply, alignIds.length ? `${PRICES_PATH}#differ` : `${PRICES_PATH}#everything`,
      r.aligned > 0 ? 'prices.d13.flash.aligned'
        : r.activatedCount > 0 ? 'prices.flash.savedActivated'
        : r.changed ? 'prices.flash.saved' : 'prices.flash.unchanged',
      { n: r.activatedCount });
  });
  app.post(`${PRICES_PATH}/product`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', priceLimitsBack(req));
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const productId = (b['productId'] ?? '').trim();
    const r = await saveShopProductRule(deps.db, s.businessId, personOf(s).id, { productId, pct: b['pct'], minimum: b['minimum'], allowIncrease: b['allowIncrease'] === 'yes' });
    if (!r.ok) {
      return reply.code(400).type('text/html; charset=utf-8').send(pricesPage(req, locale, renderPriceRules(
        await loadPriceRules(deps.db, s.businessId), locale, null, {}, { productId }, {}, {}, { pct: b['pct'] ?? '', minimum: b['minimum'] ?? '', productId })));
    }
    return flashTo(reply, `${PRICES_PATH}?product=${productId}#p-${productId}`,
      r.activated ? 'prices.flash.savedAndLive' : r.changed.length ? 'prices.flash.saved' : 'prices.flash.unchanged');
  });
  app.post('/app/business/prices', async (req, reply) => {
    // OWNER ONLY: the floor, the discount authority, the ask-above threshold.
    // Staff negotiate INSIDE her rules; they do not move them.
    const s = await ownerOnly(req, reply, 'price_rules', priceLimitsBack(req));
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const productId = (b['productId'] ?? '').trim() || null;
    const r = await savePriceRules(deps.db, s.businessId, personOf(s).id, {
      productId,
      floor: b['floor'] ?? null,
      maxDiscountPct: b['maxDiscountPct'] ?? null,
      askAbovePct: b['askAbovePct'] ?? null,
    });
    if (!r.ok) {
      // F-07: a rejected answer re-renders WITH what she typed, never blank.
      return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'prices.d13.title'), active: 'assistant',
        bodyHtml: renderPriceRules(await loadPriceRules(deps.db, s.businessId), locale, null,
          r.errors, { productId, values: { floor: b['floor'] ?? '', maxDiscountPct: b['maxDiscountPct'] ?? '', askAbovePct: b['askAbovePct'] ?? '' } }),
      }));
    }
    return flashTo(reply, priceLimitsBack(req),
      r.activatedCount > 0 ? 'prices.flash.savedActivated'
        : r.activated ? 'prices.flash.savedAndLive'
        : r.changed.length ? 'prices.flash.saved' : 'prices.flash.unchanged',
      { n: r.activatedCount });
  });

  // G22 — WHEN she comes down, and by how much. Owner-only for the same reason
  // the floor is: staff negotiate inside her rules and do not write them.
  app.post('/app/business/prices/volume', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', priceLimitsBack(req, true));
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const r = await saveVolumeDiscount(deps.db, s.businessId, personOf(s).id, {
      productId: (b['productId'] ?? '').trim() || null,
      minQty: b['minQty'] ?? null,
      discountPct: b['discountPct'] ?? null,
    });
    if (!r.ok) {
      return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'prices.d13.title'), active: 'assistant',
        bodyHtml: renderPriceRules(await loadPriceRules(deps.db, s.businessId), locale, null, {}, {}, r.errors,
          { productId: b['productId'] ?? '', minQty: b['minQty'] ?? '', discountPct: b['discountPct'] ?? '' }),
      }));
    }
    return flashTo(reply, priceLimitsBack(req, true), 'prices.flash.volumeAdded');
  });

  app.post('/app/business/prices/volume/:id/archive', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', priceLimitsBack(req, true));
    if (!s) return reply;
    const id = (req.params as { id: string }).id;
    const r = await archiveVolumeDiscount(deps.db, s.businessId, personOf(s).id, id);
    return r.ok
      ? flashTo(reply, priceLimitsBack(req, true), 'prices.flash.volumeRemoved')
      : reply.redirect(priceLimitsBack(req, true));
  });

  /**
   * The review form before K1 posted its lines here to be added at once. An
   * open tab that still posts it lands on a kept review of those lines —
   * nothing is added without the review's own ticks.
   */
  app.post('/app/products/add/confirm', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', '/app/products');
    if (!s) return reply;
    const text = String(((req.body ?? {}) as Record<string, string | undefined>)['text'] ?? '');
    if (!text.trim()) return reply.redirect('/app/products');
    const id = await startPasteImport(deps.db, s.businessId, personOf(s).id, text);
    return reply.redirect(id ? `/app/products/import/${id}` : '/app/products/add', 303);
  });
}
