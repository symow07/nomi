import { renderAskBox, renderTopicsPage, isTopic, TOPIC_STEP, ASK_PATH, TOPICS_PATH } from './askAsCustomer.js';
import { askedQuestion, QUESTION_MAX, type AskAnswer } from '../../pipeline/askAsCustomer.js';
import type { FirstLookResult } from '../../pipeline/firstLook.js';
import { renderFirstLook, LOOK_PATH, LOOK_VERDICT_PATH, VERDICTS, type Verdict } from './firstLook.js';
import { recordVerdicts, verdictCounts, type VerdictRow } from '../../db/firstLook.js';
import { weekFromForm, weekText, dayName } from '../../core/owner/week.js';
import { asciiDigits } from '../../core/safety/numerals.js';
import { notCustomerKindOf, markNotCustomer } from '../../db/notCustomers.js';
import { boardToolFacts } from '../../db/boardTools.js';
import type { BoardState, BoardTools } from './switchboard.js';
import {registerPaymentRoutes} from './paymentRoutes.js';
import {renderInvoicePaymentDoor} from './stripePayments.js';
import {invoiceLinkState} from '../../db/stripePayments.js';
import type {ConnectConfig,ConnectClient} from '../../payments/stripeConnect.js';
import { renderFollowUps } from './followUps.js';
import { readFollowUpRule } from '../../core/conversation/followUps.js';
import { followUpRule, followUpsOf, saveFollowUpRule, cancelFollowUp, type FollowUpRun } from '../../db/followUps.js';
import { registerInstagramCommentRoutes } from './instagramCommentRoutes.js';
import { sayOnPage } from './instagramComments.js';
import { GO } from './icons.js';
import { readKnowledgeProductsPage,readKnowledgeFactsPage,readKnowledgeReadingsPage } from '../../db/assistantKnowledge.js';
import { registerCatalogueRoutes, type CatalogueWebDeps } from './waCatalogueRoutes.js';
import { renderAssistantKnowledge,knowledgeView,knowledgeOpen } from './assistantKnowledge.js';
import { loadStarter, renderStarterPack } from './starterPack.js';
import { saveProductClaims } from './productClaims.js';
import { assistantReturnHref } from './assistantNavigation.js';
import { readAssistantActivity, activityShow } from '../../db/assistantActivity.js';
import { renderAssistantActivity } from './assistantActivity.js';
import { assistantArea, assistantSection, dailyAssistantScreen } from './assistantArea.js';
import { renderAssistantOverview } from './assistantOverview.js';
import { renderBooksHistory } from './booksHistory.js';
import { safeBooksReturn } from './booksNavigation.js';
import { renderBooksCashReport, renderBooksProfitReport, renderBooksSupplierReport, renderBooksSupplierEntries, renderBooksUnmatched } from './booksOverviewReports.js';
import { readBooksWaiting, readBooksOverview, readOverviewInvoices, readOverviewPapers, readOverviewPaper, readOverviewHistoryPapers, readOverviewBankLines, readOverviewCashEntries, readOverviewSuppliers, readOverviewSupplierEntries, readOverviewProfitEntries, type BooksOverviewOptions } from '../../db/booksOverview.js';
import { renderSpendingBook, type BillPrefill } from './booksSpending.js';
import { renderOwnerReport, ownerReportSheet, OWNER_REPORT_KINDS, type OwnerReport, type OwnerReportKind } from './booksOwnerReports.js';
import { periodFor, pickOf, pickName, madeReport, periodBefore, moneyReport, taxReport, customersReport, unpaidReport, type PeriodPick } from '../../db/booksOwnerReports.js';
import { listProcedures, addProcedure, archiveProcedure } from '../../db/procedures.js';
import { casesFor, startCheck, listChecks, checkById, caseTexts, decideCheck } from '../../db/cases.js';
import { renderChecksPage, renderCheckPage } from './cases.js';
import { touchWords } from '../../core/owner/cases.js';
import { applyChange, hasSavedCases, stagedChangeOf, wouldApply, type StagedChange } from '../../pipeline/caseChecks.js';
import { renderProceduresPage, exampleOf } from './procedures.js';
import { renderShopifyOrdersPage, SHOPIFY_ORDERS_PAGE, type ShopifyConnectRefusal } from './shopifyOrders.js';
import { readShopifyForm } from '../../core/onboard/shopifyGraphql.js';
import { readStoreGrant } from '../../net/shopifyOrders.js';
import {
  disconnectShopify, liveShopifyConnection, recentOrderLookups, saveShopifyConnection, sealShopifyCredential, setAnswerOrders,
} from '../../db/shopifyConnections.js';
import { validateProcedure } from '../../core/owner/procedures.js';
import { spendingChoices, recordBill, payBill, addCategory, archiveCategory, addRecurring, archiveRecurring, waitingProposals, unpaidBills, listRecurring, decideProposal, spendingToday, spentBetween } from '../../db/booksSpending.js';
import { dayOf, isEvery } from '../../core/books/spending.js';
import { renderBooksOverview, renderBooksReportsHome, booksDoors, booksDay, type ScopeAccount } from './booksOverview.js';
import type { BooksSetupState } from './booksSetup.js';
import { renderBooksSwitchPage, BOOKS_SWITCH_PATH } from './booksSwitch.js';
import { postStartingBalances, startWithNothing, startingBalancesOf, startingBalancesDone } from '../../db/booksStart.js';
import { renderBooksAccountsPage, renderBooksChartPage, renderStartingBalances, renderInvoicesOutPage, renderTaxSection, accountOption, moneyCandidates, POSTING_FIELDS, type AccountsDraft } from './booksSettingsPages.js';
import { picked } from './settingsPage.js';
import { booksArea } from './booksArea.js';
import { renderNameIdentity, channelsFromForm } from './assistants.js';
import { settingsArea,settingsPageLinks,renderSettingsIndex,type SettingsMenuFacts } from './settingsArea.js';
import { settingsFacts } from '../../db/settingsStates.js';
import { settingsGroup,settingsHref,SETTINGS_MOVES,ASSISTANT_OLD_PREFIXES,assistantMoved } from './settingsNavigation.js';
import { addDecimal, compareDecimal, decimal, mulDecimal, roundDecimal, signOf, type Decimal } from '../../core/types/decimal.js';
import { guideFileAt } from './guide.js';
import { renderGoLiveList } from './goLive.js';
import { loadGoLiveList, GO_LIVE_PATH } from '../../db/goLive.js';
import { setupProgress } from '../../db/setup.js';
import { markConversationOpened } from '../../db/conversationOpened.js';
import { markReaderOpened, markReaderSeen, viewersOf, isPersonId } from '../../db/conversationReaders.js';
import { snoozeForOf, snoozeUntil, snoozeConversation, markConversationDone, bringConversationBack, addStaffNote } from '../../db/conversationShelf.js';
import { providerRefusing } from '../../db/providerState.js';
import { CAPABILITIES, type Capability } from '../../core/conversation/autonomy.js';
import { allowanceOf, allowanceUsed, copilotAllowanceFor, copilotAllowanceOf, PHOTO_READS_A_DAY } from '../../db/allowance.js';
import { connectionGate, approvalState, askApproval } from '../../db/connectionApproval.js';
import { verifyStripeEvent, type StripeClient } from '../../billing/stripe.js';
import { billingState, plansOnOffer, ownPlan, chooseBilling, setStripeCustomer, setExtraCeiling, selfServeTrialDays, billingHoldReason, cardNeeded, sitePricing, billingRequiredOn } from '../../db/billing.js';
import { renderBilling, BILLING_CEILING_ACTION } from './billing.js';
import { handleStripeEvent } from '../../pipeline/billing.js';
import { ownerLoginEmail } from '../../db/backups.js';
import { whereSeenFrom } from '../../core/owner/whereSeen.js';
import { renderApprovalCard } from './connectionApproval.js';
import { notifyOperatorOfConnectionAsk, notifyOperatorOfWhatsAppNumber, notifyOperatorOfHelpRequest } from '../../pipeline/notify.js';
import { normalizePhone } from '../../core/channel/phone.js';
import { loadReady, renderReady } from './ready.js';
import { earnedRung } from '../../db/ramp.js';
import { rungOf, rungOfLevel } from '../../core/trust/ramp.js';
import { workspaceZone } from './zone.js';
import { workspaceCurrency } from '../../db/currency.js';
import type { PendingQuestion } from '../../core/types/conversation.js';
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import multipart from '@fastify/multipart';
import { sql } from 'kysely';
import { withTenantTx, lockConversation, type Db, type Tx } from '../../db/client.js';
import { keptFace } from '../../db/faces.js';
import { readCustomersPage, readCustomerSelection, customerFilters, customerFilterChoices, CUSTOMER_FILTER_KEYS } from '../../db/customers.js';
import { addCustomer, readDetails, saveDetails, csvCell, type CustomerDetails, type DetailsError } from '../../db/customerEdits.js';
import { renderCustomerAdd, renderCustomerDetails, renderAbout, renderCustomerFields, type CustomFields } from './customerAdd.js';
import { listFields as listCustomerFields, addField as addCustomerField, removeField as removeCustomerField, readFieldValues, saveFieldValues, listSegments, saveSegment, removeSegment, segmentQuery } from '../../db/customerFields.js';
import { readCustomerOrdersPage } from '../../db/customerOrders.js';
import { productArea } from './productArea.js';
import { productReturnHref } from './productNavigation.js';
import { renderCustomers, renderCustomerRecord, customerArea, customerReturnHref } from './customers.js';
import { renderPersonSection, renderSamePersonPage, samePersonBack } from './samePerson.js';
import { dismissPair, linkPersons, makeLinkCode, personView, setPersonMain, suggestedPairs, unlinkPerson } from '../../db/persons.js';
import { renderCustomerOrders } from './customerOrders.js';
import { cardOpenedFrom } from './customerCard.js';
import { tenantRepos } from '../../db/repos.js';
import { loadOperationsSnapshot, readAttention } from './operations.js';
import { loadSplitData, renderSplitToday } from './splitToday.js';
import { savedTotalOf, renderInvoiceTotal, renderCreditTotal, creditInvoiceOf } from './booksInvoices.js';
import { renderSplitInbox } from './splitInbox.js';
import { safeInboxReturn } from './inboxNavigation.js';
import { stageOf } from '../../db/customerStage.js';
import { face } from './faces.js';
import { profileMenu } from './profileMenu.js';
import { APPS_PAGE, renderAppsPage } from './appsPage.js';
import { readSendingState, SENDING_PAGES } from './sendingStatus.js';
import { foldDoors } from './folds.js';
import { loadProof, renderProof, notFoundPage, issueProofLink, revokeProofLink, loadProofLinkState } from './proof.js';
import { loadProformaPage, renderProformaPage } from './proforma.js';
import { makeProformaLink, stopProformaLink, proformaUrl } from '../../db/proformaLinks.js';
import { resolveInvoiceLink } from '../../db/invoiceLinks.js';
import { zoneOf } from '../../db/zone.js';
import { invoicePdfViewOf, invoiceSendHistory, invoiceSendingOn, invoiceSettingsOf, saveInvoiceSettings, sendableInvoice } from '../../db/invoiceSending.js';
import { invoicePdf, invoicePdfFilename } from '../../core/books/invoicePdf.js';
import { invoiceConversation, sendInvoice } from '../../outbound/invoiceSend.js';
import { proofUrl } from '../../db/proofs.js';
import { loadInsights, renderInsights } from './insights.js';
import { connectMetaChannel, metaLinkStatus } from './metaChannels.js';
import { renderMetaPagePicker } from './metaConnect.js';
import { completeTikTokConnection, disconnectTikTokAccount, type TikTokConnectDeps } from '../../channels/tiktok/connect.js';
import { tiktokAuthorizeUrl } from '../../channels/tiktok/api.js';
import { liveTikTokAccount } from '../../db/tiktokAccounts.js';
import { renderWhatsAppNumberPicker } from './whatsappConnect.js';
import { completeWhatsAppConnection, disconnectWhatsAppAccount, whatsAppAccountToken, type WaConnectDeps, type WaConnectOutcome } from '../../channels/whatsapp/connect.js';
import { submitReopenTemplate, reopenTemplateStatuses } from '../../channels/whatsapp/templates.js';
import { reopenLanguageOf, reopenParam, type ReopenLanguage } from '../../core/channel/reopen.js';
import { waDialogUrl, type WaLogin } from '../../channels/whatsapp/embeddedSignup.js';
import { liveWhatsAppAccount } from '../../db/whatsappAccounts.js';
import { reopenFor, listReopenTemplates, recordSubmitted, recordStatuses } from '../../db/whatsappTemplates.js';
import {
  metaDialogUrl, mintMetaState, readMetaState, sameMetaNonce, completeMetaConnection, disconnectMetaAccount, unsubscribeMetaPage, metaAccountToken,
  type MetaLogin, type MetaConnectDeps, type MetaConnectOutcome,
} from '../../channels/meta/connect.js';
import type { InboundLink } from './channels.js';
import { renderPrivacy, renderDataDeletion, renderLegalTerms, renderCookies, renderRefunds, TERMS_VERSION, type LegalFacts } from './legal.js';
import { renderSite, renderSitePage, siteHostsInForce, hostOf, isAppPath, appAddress, type SiteInput } from '../site/site.js';
import { SITE_SLUGS } from '../site/shell.js';
import { renderRequestPage, renderRequestSent, checkRequest, type RequestValues, type RequestError } from '../site/request.js';
import { keepSiteRequest, markSiteRequestTold } from '../../db/siteRequests.js';
import { DEFAULT_PROCESSOR, HOSTING, processorLabel, transcriberProcessor } from '../../core/legal/processors.js';
import { signupHeldForTransfer } from '../../core/legal/transfer.js';
import { canonicalCountry } from '../../core/owner/business.js';
import type { AdvisorMemory } from '../../advisor/memory.js';
import type { OutreachChannel } from '../../core/channel/registry.js';
import { decideUncertainSend } from '../../outbound/uncertain.js';
import {
  loadInboxList, loadConversationDetail, renderConversationDetail,
  buyersHref, productName, type InboxFilter,
} from './inbox.js';
import {
  liveAnswer, conversationMark, buyersMark, todayMark, todayDecisionRevision, conversationWatch, buyersWatch, todayWatch, practiceWatch, assistantWorking, billingMark, billingWatch, type LiveKind,
  railAnswer, railSaid, newestWaiting, railMomentOf,
  channelsMark, channelsWatch,
} from './live.js';
import { renderYourAccounts, type YourAccounts } from './yourAccounts.js';
import { loadToday } from './today.js';
import { renderMetaHelp } from './help.js';
import { checkMetaAccount } from '../../channels/meta/health.js';
import { liveMetaAccount, markMetaAccountNeedsAttention, newestInboundOnMeta } from '../../db/metaAccounts.js';
import { practiceMediaKind } from '../../db/practiceMedia.js';
import { decryptSecret, encryptSecret, credentialFingerprint } from '../../security/credentials.js';
import {
  loadChannels, renderChannelScreen, notificationNumberSection, renderConnectGuide, channelFlash, CHANNEL_SCREENS, CHANNELS_HOME,
  channelScreenHref, channelScreenTitle, screenOfChannel, EMAIL_SAVE, type ChannelScreen, type EmailKept,
  disconnectChannel, reconnectChannel, testChannel, saveOwnerPhone, connectConfiguredNumber, hostChannelsFor,
} from './channels.js';
import {
  loadProductList, loadProductPage, loadProductDetail, renderProductList, renderProductDetail, renderProductMissing, businessKind,
  renderAddForm, updateProduct, removeProductName, removeProductTier, renderPhotoRefusal, type PhotoRefusal,
  PRODUCT_EDIT_GROUPS, productEditGroup, type ProductEditField, addMethodOf,
} from './products.js';
import { addOrderLine, removeOrderLine, setPaymentState, setShippingAddress, isPaymentState } from '../../db/orderLines.js';
import { addOneProduct } from './productAddOne.js';
import {
  startPasteImport, startPhotoImport, loadReviewModel, saveReview, confirmWithFloors, rereadImport, dropStagedImport,
  stagedFlash, renderImportReview, renderFloors, openImportOf, importPhoto, notFoundImport, MAX_PHOTOS, type PhotoIn,
  importedProducts, askAboutThree, renderAskAboutThree, renderAskedQuestions, extractRefused,
} from './importFlow.js';
import type { CatalogExtractor } from '../../core/onboard/catalogImport.js';
import { looksLikeXlsx, xlsxRows, rowsAsCsv } from '../../net/xlsx.js';
import { startStoreImport, startTableImport, looksLikeTable, applyColumns, mappingFrom, renderColumns, type StoreFormRefusal, type ShopifyFormProps } from './storeImport.js';
import { readStoreAddress } from '../../core/onboard/storeAddress.js';
import { shopifyTransport, storefrontLocked, type ShopifyTransport } from '../../net/shopifyAdmin.js';
import { startShopifyImport } from '../../db/shopifyImport.js';
import { loadSetupMilestones } from '../../db/setupMilestones.js';
import { contactImportScope } from './contactImportRoutes.js';
import type { Kept } from './rows.js';
import { publicFetcher, type StoreFetcher } from '../../net/publicFetch.js';
import { parseTable } from '../../core/onboard/csvTable.js';
import {
  HS_BASE, KEPT_HOME, PROMISES_SAVE, ORDERS_PAGE, loadOrderStaleDays, saveOrderStaleDays, ordersDoor, renderOrdersPage, loadPromiseForms, renderPromiseForms, submitPromises, loadHub, loadQuestion, submitAnswer, skipAnswer, questionOf, renderHub, renderQuestion,
} from './howYouSell.js';
import { isKeptElsewhere, type Question } from '../../core/owner/howYouSell.js';
import { vouchClaim } from '../../db/howYouSell.js';
import { cutClaims, cutPhrase, openClaims } from '../../core/owner/draftCut.js';
import { pricesGoToOwner, setPricesGoToOwner } from '../../db/selling.js';
import { notifyOperatorOfSignup, notifyOperatorOfSiteRequest } from '../../pipeline/notify.js';
import { SERVICE_WORKER, appManifest } from './phone.js';
import type { MetaReview } from '../../core/channel/metaReview.js';
import { APP_ICONS, FAVICON_ICO } from './appIcons.js';
import { loadPhoneAlerts, addPhone, removePhone, testPhones, renderPhoneAlerts, loadAlertWays, chooseAlertWay, alertWayNow, alertsFrom, NOTIFICATIONS_SAVE, type AlertsKept, type PushOut } from './phoneAlerts.js';
import {
  loadPriceRules, savePriceRules, renderPriceRules, countUnauthoredPriceRules, saveShopRule, saveShopProductRule, PRICES_PATH,
  saveVolumeDiscount, archiveVolumeDiscount,
} from './priceRules.js';
import { loadOrder, recordOrderUpdate, renderOrder, proformaText, proformaFileName, orderTitle } from './orders.js';
import {
  loadPeople, addPerson, removePerson, renamePerson, setPersonRole, renderPeople, personForCode, ownerPerson, hashCode, TEAM_PAGE, TEAM_INVITE_PAGE, TEAM_ROLES_PAGE, awayDay,
  mintIssuedCode, readIssuedCode, ISSUED_COOKIE, ISSUED_PATH, ISSUED_TTL_MS, INVITE_DAYS, TEAM_LINK_ACTION,
} from './people.js';
import {
  addAssistantFromForm, archiveAssistantById, assistantFlash, loadAssistants, updateAssistantFromForm,
} from './assistants.js';
import { assistantNameOfConversation } from '../../db/assistants.js';
import { workspaceFacts, type WorkspaceFacts } from '../../db/workspace.js';
import { readBuyerCounts, lensOf, searchOf } from '../../db/buyersList.js';
import { handToAssistant } from '../../conversations/assistant.js';
import { OUTREACH_CHANNELS } from '../../core/channel/registry.js';
import { outreachSettings, setOutreach } from '../../db/outreach.js';
import { DAILY_OUTREACH_CEILING } from '../../core/channel/limits.js';
import { setSendingDomain, sendingDomain } from '../../db/sendingDomain.js';
import { applyUnsubscribe, claimFrom, renderUnsubscribe, renderUnsubscribed } from './unsubscribe.js';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { suppressionFor } from '../../core/outreach/events.js';
import { suppress as suppressIdentityRow } from '../../db/contacts.js';
import { normalizeIdentity } from '../../core/outreach/consent.js';
import {
  type ContactsFlash, addContactFrom, archiveContactById, attestConsent,
  loadContacts, reachOf, renderContacts, renderSuppressConfirm, renderWriteFirst, suppressIdentity,
} from './contacts.js';
import { writeFirst } from '../../outbound/writeFirst.js';
import {
  OAUTH_PROVIDERS, authorizeUrl, mintOAuthState, pkcePair, readOAuthState, sameNonce,
  type OAuthClient, type OAuthClients, type OAuthFetch,
} from '../../connectors/oauth.js';
import { completeMailConnection, disconnectMailbox } from '../../channels/email/connectMailbox.js';
import { loadAccounts, renderAccounts, mailConnectable } from './connect.js';
import { checkSendingDomainNow } from '../../outbound/domainCheck.js';
import {
  addProspect, enrichmentsFor, keyStatus, lookUpCompany, removeKey, saveKey, searchProspects,
  type ProspectDeps,
} from '../../prospects/service.js';
import type { ProspectSourceFor } from '../../connectors/contract.js';
import { failureKey, filterFromQuery, renderProspects } from './prospects.js';
import { parseInboundMail } from '../../channels/email/inbound.js';
import { recordEmailReply } from '../../pipeline/emailReply.js';
import { enroll } from '../../outbound/sequences.js';
import {
  type SequenceFlash, addStepFrom, approveSequenceFrom, archiveSequenceById, createSequenceFrom,
  confirmFollowUpById, loadSequenceDetail, loadSequenceList, renderSequenceDetail, renderSequenceList, stopEnrollmentById,
  updateStepFrom,
} from './sequences.js';
import { type Person, type OwnerOnlyAction, mayDo, LEAD_MAY, seesTeamReport, heldByName, booksMay, validatePerson } from '../../core/conversation/people.js';
import { renderFollowUpsPage, FOLLOW_UPS_PAGE } from './employee.js';
import { loadEmployee, renderEmployee, renderEmployeeScreen, EMPLOYEE_SCREENS, screenHref, screenTitle, aloneInForce, NAME_HOME, PERMISSIONS_SAVE, type PermissionsExtra, type HerContext, type TalkAbout } from './employee.js';
import { loadCustomerFile, renderCustomerFile, renameBuyer, customerFileTitle } from './conversations.js';
import { renderReport } from './reports.js';
import { loadReport, parsePeriod, type ReportPeriod } from '../../db/reports.js';
import { monthFrame, readMinutesPerReply, saveMinutesPerReply, saveMonthMail } from '../../db/monthReport.js';
import { isMonth } from '../../core/report/month.js';
import { renderCalendar, parseCalendarQuery, legacyCalendarAddress } from './calendar.js';
import { renderListPane, renderPanes, paneRowOf, labelsBlock, customerFacts } from './panes.js';
import { loadCustomerPanel } from '../../db/customerPanel.js';
import { loadCatchUp } from '../../db/catchUp.js';
import { recordSpendAlone } from '../../db/usage.js';
import { loadCalendar } from '../../db/calendar.js';
import { readEntry, addEntry, removeEntry, restoreEntry, firstDayOfWeek, businessCountry } from '../../db/calendarEntries.js';
import { markPromiseKept } from '../../db/promisedDates.js';
import { saveIdentifiers, loadBusinessProfile, renderSetup, renderSettingsHome, renderProfile, saveBusinessProfile, loadZoneChoice, saveZone, loadCurrencyChoice, saveCurrency, loadForbidden, addForbidden, removeForbidden, restoreForbidden, forbiddenSection, loadRates, setRate, renderCurrency, loadClosures, addClosure, removeClosure, restoreClosure, renderHours, closureDateField,
  loadSamples, saveSamplePolicy, saveSampleAddress, markSampleHandled, renderSampleRequests,
  loadTerms, saveTerms, sellingTermsSections, sellingAnswers, validateProfile,
  PROFILE_PAGE, PROFILE_DETAILS_PAGE, PROFILE_CONTACT_PAGE, PROFILE_PART_PAGE, type ProfilePart, HOURS_PAGE, HOLIDAY_PAGE, CURRENCY_PAGE, SELLING_PAGE } from './settings.js';
import { validateIdentifiers } from '../../core/books/identifiers.js';
import { isZone } from '../../core/owner/zones.js';
import { validateTradeTerms } from '../../core/commerce/terms.js';
import { validateSamplePolicy } from '../../core/commerce/samples.js';
import { loadFactory, loadFactoryRehearsal, renderFactory, renderBusinessScreen, loadBusinessMenu, profileFinished, BUSINESS_SCREEN_PATH, type BusinessScreen, type GoLiveExtras } from './factory.js';
import { channelSendPlan, sendPlan, windowState, type TemplateState } from '../../core/channel/window.js';
import { activate, deactivate, setPilotMode } from '../../channels/activation.js';
import { stopAssistant, startAssistant } from '../../db/assistantStop.js';
import { keepDraftEdit, keepUnsentReply, clearUnsentReply, draftTextOf, draftConversationOf, sameWords } from '../../db/ownerWords.js';
import { addToAllowlist, archiveFromAllowlist } from '../../channels/allowlist.js';
import { ownerSendFacts } from '../../db/channels.js';
import { standingOptOut, draftNotice, liftOptOut, recordOwnersOptOut } from '../../db/optOuts.js';
import { precheckOwnerSend } from '../../core/channel/lifecycle.js';
import { autonomyReleased } from '../../core/conversation/disclosure.js';
import { aloneNow } from '../../core/conversation/aloneNow.js';
import {
  loadPilotRunbook, renderTechnicalSection, loadPilotFeedback, attest, nameAssistant, runValidation, type AttestKey,
} from './pilot.js';
import { readDeployment } from './deployment.js';
import { metered } from '../../llm/meter.js';
import { COSTS_PAGE, renderCostsPage } from './costReport.js';
import { loadCostReport } from '../../db/costReport.js';
import { monthStart } from '../../core/owner/costReport.js';
import { checkMetaReadiness } from '../../core/channel/metaReadiness.js';
import {
  loadKnowledgeIndex, loadProductKnowledge, renderProductKnowledge, renderKnowledgeRefusal,
  teachKnowledge, correctKnowledge, archiveKnowledge, restoreKnowledge, setCertification, type KnowledgeFlash,
} from './knowledge.js';
import { loadKnowledgeOps, loadUsageFacts, renderKnowledgeOps, renderKnowledgePeriod, parseRange as parseKnowledgeRange } from './knowledge-insights.js';
import { renderComponents } from './components.js';
import {
  loadPracticeView, renderSandbox, sayInPractice, sayMediaInPractice, parseTotal,
  renderPracticeChecklist, practiceUrl, tryItemsFor, trySays, packSays,
} from './sandbox.js';
import { practiceCopyOf, refreshPractice, activePracticeConversation, startPracticeOver, setPractice, practiceSettings, PRACTICE_DAILY_LIMIT, practiceLinesToday, practiceProductName, practicePackOf, askedOnCopy } from '../../db/practice.js';
import { packFor, isPackCase } from '../../core/owner/practicePack.js';
import { observeChecklist, settleTotals } from '../../db/practiceChecklist.js';
import { loadReadiness } from '../../db/readiness.js';
import { SCENARIOS } from '../../trust/scenarios.js';
import type { InboundJob } from '../../queue/boss.js';
import { promoteCapability, revokeCapability, chooseAutonomyLevel } from '../../pipeline/capability.js';
import { isAutonomyLevel, levelOf, type AutonomyLevel } from '../../core/conversation/autonomyLevel.js';
import { defaultAssistantName } from '../../core/owner/assistants.js';
import { answerSpotCheck } from '../../pipeline/spotChecks.js';
import { asViewer } from '../../db/viewer.js';
import { applyOwnerCommand } from '../../pipeline/approve.js';
import { confirmOrderProposal, stepIntoOrder } from '../../pipeline/orderProposal.js';
import { prepareOrderFromMaybe } from '../../pipeline/maybeOrder.js';
import { takeOver, resumeAi, handTo } from '../../conversations/takeover.js';
import { ownerReply, ownerPhoto, ownerFile, ownerProductCard } from '../../outbound/ownerReply.js';
import { saveProductPhoto, removeProductPhoto, servedProductPhoto } from '../../db/productPhotos.js';
import { servedReplyFile } from '../../db/replyFiles.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import type { PageTranscriber, DocumentReader, DraftTranslator, ReplyRewriter, PageFactsReader, AdvisorModel } from '../../llm/ports.js';
import { REWRITE_ACTIONS, checkRewrite } from '../../advisor/rewrite.js';
import { gateLanguage } from '../../core/conversation/gateLanguage.js';
import { discoverSite, readSitePages, readDocument, renderIntakeForms, renderSitePages, SITE_PAGES_AT_MOST, type DocumentRefusal } from './knowledgeIntake.js';
import { startPageFacts, loadProposal, confirmPageFacts, renderPageFactsForm, renderProposal, renderReread, rereadCharge, rereadPageFacts, sourceLabel, isPasted, type PageFactsKept, type PageFactsRefusal } from './pageFacts.js';
import { advisorRoutes, ownName, type AdvisorIO } from './advisor.js';
import { helpRoutes, helpForCopilot } from './helpPanel.js';
import { conversationAdvisorRoutes } from './conversationAdvisor.js';
import { renderCopilotPanel } from './copilotPanel.js';
import { advisorHistoryRoutes } from './advisorHistory.js';
import {
  shell, loginPage, type LoginProblem, signupPage, verifyPage, setPasswordPage, forgotPasswordPage, type SetPasswordProblem, errorPage, esc, wordsHtml, back, isOutreachRoute, isExportRoute, isMoroccanBooksRoute, conversationUrl, MERGED_INTO_BUYERS, assetAt, missingPage, deeper, notFoundInside, ASSISTANT_HOME,
} from './layout.js';
import { FLASH_COOKIE, FLASH_TTL_MS, mintFlash, readFlash, saidFlash, liveRegion, flashBanner, type Flash, type FlashPart, type FlashDoor } from './flash.js';
import type { SystemMail } from '../../channels/email/systemMail.js';
import { refusedByCap } from '../../core/ops/mailCap.js';
import { issueOtp, reissueOtp, redeemOtp } from '../../db/otp.js';
import {
  newOtpCode, otpHash, mintPendingOtp, readPendingOtp, mintKnownDevice, isKnownDevice, maskEmail,
  OTP_TTL_SECONDS, PENDING_TTL_MS, DEVICE_TTL_MS, type OtpPurpose,
} from '../../security/otp.js';
import { renderAccount, ACCOUNT_SAVE } from './account.js';
import { validateOwnerPhone } from '../../pipeline/notify.js';
import { loadBusinessKind, saveBusinessKind, businessKindProblem, businessKindUnchanged, type BusinessKindView } from './businessKind.js';
import { tradesForExport } from '../../core/owner/sellingStyle.js';
import { keepsMoroccanBooks } from '../../core/books/identifiers.js';
import { makeThrottle, callerKey } from './throttle.js';
import { csvFile, csvFilename } from '../../core/owner/csv.js';
import { exportSubjectOf, downloadName, loadExport, recordExport, EXPORT_SUBJECTS } from './dataExport.js';
import { zipWrite } from '../../net/zip.js';
import { makeBooksFile, booksHoldingTx } from '../../db/booksExport.js';
import { taxStartForm, renderBooksOff, ACCOUNTANT_ALSO, booksRouteOf, renderBooksConnections, renderWorkbookPage, renderWorkbookRefused, renderWriteConflicts, ledgerWhy, xeroWhy } from './books.js';
import { qboAuthorizeUrl, qboConnector, type QboCall, type QboClient } from '../../books/connectors/quickbooks.js';
import { xeroAuthorizeUrl, xeroConnector, type XeroClient } from '../../books/connectors/xero.js';
import { booksConnector } from '../../books/connectors/registry.js';
import { createSpreadsheet, sheetsAccess, sheetsAuthorizeUrl } from '../../books/connectors/sheets.js';
import { odooKeyState } from '../../books/connectors/odoo.js';
import { publicPost, type PublicPost } from '../../net/publicFetch.js';
import { disconnectSystem, loadConnection, noteRead, saveConnection, staleGrants } from '../../db/booksConnections.js';
import { giveBackFirst, retryStaleGrants } from '../../books/staleGrants.js';
import { readBooks, readInBooks, rememberWritten, type BeforeBooks } from '../../db/booksInterchange.js';
import { writeBackOdoo, writeBackQuickbooks, writeBackSheets, writeBackXero, type WriteResult } from '../../books/writeBack.js';
import { readConnectedSystem, silentSince } from '../../books/readIn.js';
import { discardEntry, draftEntry, draftEntryForm, entryChoices, listEntries, loadEntry, postEntry, redraftEntry, reverseEntry, type DraftLine, type EntryRefusal } from '../../db/booksEntries.js';
import { ENTRY_CUSTOM, ENTRY_FORM_LINES, formLines, lineCustom, renderBooksOrders, renderEntries, renderEntry, renderNewEntry } from './booksEntries.js';
import { addField, customFromForm, listFields, setFieldInUse } from '../../db/booksFields.js';
import { renderFields, customInputs } from './booksFields.js';
import { renderSavedReplies, renderSavedReply } from './savedReplies.js';
import { renderLabels } from './labels.js';
import { rotationOf, setPersonTurn, setRotationOn } from '../../db/rotation.js';
import { renderTeamGroups, TEAM_GROUPS_PAGE } from './teamGroups.js';
import { groupsView, teamPeople, makeCode, setGroup, matchMember, setTrusted, unlinkGroup } from '../../db/teamGroups.js';
import { answerSuggestions, dismissSuggestion, teachSuggestion } from '../../db/answerSuggestions.js';
import { renderAnswerSuggestions } from './answerSuggestions.js';
import { latestSurveyAnswers, setSurveysAfterClose, setSurveysOn, surveyFacts } from '../../db/surveys.js';
import { renderSurveys } from './surveys.js';
import { mountWebChat, type WebChatDeps } from './webChat.js';
import { makePapersArchive } from '../../db/papersCopy.js';
import { chatPageKey, setChatPage } from '../../db/webChat.js';
import { setTelegram, telegramCode } from '../../db/telegram.js';
import { GREETING_LOCALES, greetingText, type GreetingLocale } from '../../core/conversation/greeting.js';
import { TAUGHT_KNOWN_MIN_RELEVANCE } from '../../pipeline/turn.js';
import { labelsOf, listLabels, putLabel, renameLabel, setLabelArchived, takeOffLabel } from '../../db/labels.js';
import { addSavedReply, buyerLanguageOf, listSavedReplies, savedReplyOf, setSavedReplyArchived, updateSavedReply } from '../../db/savedReplies.js';
import { SAVED_REPLY_LANGUAGES, boxWithSaved, savedReplyFor, savedReplyTexts } from '../../core/owner/savedReplies.js';
import type { Suggestion } from '../../pipeline/suggestReply.js';
import { fieldsOf } from '../../db/booksInterchange.js';
import { applyCgncChart, booksAccountsOf, draftInvoiceFromOrder, invoiceTermsOf, ordersToEnter, saveBooksAccounts } from '../../db/booksOrders.js';
import { loadParty, mergeParties, nextPartyCode, partiesList, partyForClient, salesCustomersFor, saveParty, setPartyActive } from '../../db/booksParties.js';
import { partyValues, renderNewParty, renderParty, renderPartyList } from './booksParties.js';
import { defaultPeriod, fecData, packData, trialBalanceOf } from '../../db/booksReports.js';
import { fecFile, fecFileName, fecFileNameProblem, numberingProblems, FEC_FILENAME_DEFAULT } from '../../core/books/fec.js';
import { accountantPack, type PackWords } from '../../core/books/pack.js';
import { adsDialogUrl, adsStateSecret, exchangeAdsCode, listAdAccounts, type AdsFetch, type AdsLogin } from '../../channels/meta/adSpend.js';
import { archiveAdConnection, connectAdAccount, lastRead as lastAdRead, openRead as openAdRead, linkRecorded, liveAdConnection, lockAdRecord, monthComparison, recordOffer, spendMonths } from '../../db/adSpend.js';
import { renderAdSpendCard, renderAdAccountPicker, chosenMonth, adsAsked, placeName, type AdSpendView } from './adSpend.js';
import { parseDecimal } from '../../core/types/decimal.js';
import { formFigure } from '../../db/booksEntries.js';
import { dayIn, monthDays } from '../../core/ads/spend.js';
import { REQUIRED_SCHEMA_VERSION } from '../../db/schemaVersion.js';
import { xlsxWrite } from '../../net/xlsx.js';
import { addClosingJournal, addOpeningJournal, checklistFor as closeChecklistFor, closeState, closeYear, lockTo, openYear, reopenTo, startBooks, statementGaps, type CloseRefusal } from '../../db/booksClose.js';
import { renderClose } from './booksClose.js';
import { renderFec, renderTrialBalance, type FecYearView } from './booksReports.js';
import { renderPaper, renderSpending, renderSpendingDraft, type PaperChoices } from './booksPapers.js';
import { draftFromReading, keepReading, paperOf } from '../../db/booksDocuments.js';
import { checkReading, parseReadingAnswer } from '../../core/books/reading.js';
import { discardInvoice, draftInvoice, draftInvoiceForm, issueInvoice, loadInvoice, previewInvoiceTotals, recordPayment, redraftInvoice } from '../../db/booksInvoices.js';
import { INVOICE_FORM_LINES, PARTY_CUSTOM, invoiceReturnHref, renderBank, renderStatementColumns, renderInvoice, renderInvoices, renderNewInvoice, renderCreditNote, renderNewCreditNote, renderCreditNotesList } from './booksInvoices.js';
import { creditable, creditPreview, discardCreditNote, draftCreditForm, draftCreditNote, issueCreditNote, listCreditNotes, loadCreditNote, redraftCreditNote, type CreditLineInput } from '../../db/booksCreditNotes.js';
import { bankAccounts, importStatement, keepStatementLayout, lineForBill, lineMatchCount, matchBillToLine, matchedLines, matchLine, openLines, paymentAccounts, statementLayoutFor, unmatch } from '../../db/bankStatements.js';
import { csvRows, DATE_FORMATS, guessLayout, headerKey, layoutOf, readCsvWithLayout, readStatement, statementFormatOf, type CsvLayout, type DateFormat, type StatementRead } from '../../core/books/statements.js';
import { readTypedAmount } from '../../core/commerce/amount.js';
import { CURRENCIES, moneyFromRow } from '../../core/types/money.js';
import { configProblems } from '../../core/books/connector.js';
import { iceAsTyped, isIce, ICE_COUNTRY } from '../../core/books/identifiers.js';
import { checkRegistry } from '../../core/books/registry.js';
import { COUNTRY_PACKS, einAsTyped, isBooksCountry, isEin, taxRateOf, usStateOf, isTaxBasis, vatNumberOf } from '../../core/books/countryPacks.js';
import { addLocalTax, addStateTax, changeSalesTaxRate, countryBooksOf, loadCountryPack, moneyAccountChoices, salesTaxesOf, saveBooksCountry, saveCountryIdentifier, saveTaxBasis, setMoneyAccounts } from '../../db/booksCountry.js';
import { renderBooksCountry, type CountryForm } from './booksCountry.js';
import type { DocumentStores } from '../../db/documents.js';
import { loadBuyerCopy } from './buyerCopy.js';
import { askWorkspaceDeletion, loadDataRights, renderDataRights, withdrawDeletion, buyerDeletionNote, BUYER_NOTE_MAX } from './dataRights.js';
import { eraseCustomerNow, closeWorkspace, erasureNotice, renderEraseAsk, renderCloseAsk, renderClosed } from './erasure.js';
import { dismissDeletionAsk } from '../../db/deletionAsks.js';
import { samePersonOf } from '../../db/samePerson.js';
import { markLedgerMailed } from '../../db/erasureMail.js';

/** The ids of ledger lines, as the erasure returned them. */
const ledgerIds = (lines: readonly Record<string, unknown>[]): string[] => lines.map((l) => String(l['id'] ?? '')).filter((x) => x !== '');
import { dayKey, addDays, dayStart } from '../../core/owner/i18n/format.js';
import { makeLivenessCache, readLiveness, livenessKey, sessionStands } from './liveness.js';
import {
  lookupLogin, recordLoginAttempt, personForCodeHash, provisionAccount, inviteIsOpen, selfServeCount, loginOfPerson, setPassword,
  setupLinkEmail, spendSetupLink, requestRecoveryLink, markLoginEmailProven, inviteLogin, type InviteOutcome,
} from '../../db/accounts.js';
import { SETUP_TOKEN, setupTokenHash } from '../../security/setupLink.js';
import { loggableMessage } from '../../security/loggable.js';
import { hashPassword, verifyPassword, spendAVerification, PASSWORD_MIN, PASSWORD_MAX } from '../../security/password.js';
import { validateSignup, normalizeEmail, isEmailShape, signupModeInForce, type SignupMode, type SignupProblem, type SignupField } from '../../core/owner/signup.js';
import { BOT_CHECK_WIDGET, limitedDomainOf, type BotCheck, type SignupGuard } from './botCheck.js';
import { checkSignup, markSignupAttempt, markSignupRefused, markSignupWorkspace, newSignupDeviceId, signupDigests, type SignupCheck } from '../../db/signupMarks.js';
import { signupModeSet, claimSignupThrottle } from '../../db/signupGuard.js';
import { endSession, sessionEnded } from '../../db/endedSessions.js';
import { makeSessionCodec, codeMatches, localPath, parseCookies, SESSION_TTL_MS, type OwnerSession } from './session.js';
import { type Locale, LOCALES, SERVED_LANGUAGES, resolveLocale, parseLocale } from '../../core/owner/i18n/locale.js';
import { countryName, type MessageKey, t as mailT } from '../../core/owner/i18n/messages.js';
import { t, makeNameCache, withAssistantName, withWorkspace, withNeedsYou, needsYouCount, outreachShown, booksShown, exportSettingsShown, viewerRole, businessName, setupState, assistantName } from './say.js';
import type { ReportError } from '../../core/ops/appErrors.js';
import * as show from './values.js';
import { searchWorkspace, renderSearch, SEARCH_MAX } from './globalSearch.js';
import { readAlertsNow, renderAlerts } from './alertsList.js';
import { saveMorningSetting } from '../../db/morningSummary.js';
import { parseQuietHours } from '../../core/owner/morningSummary.js';

/**
 * M9 — Command Center web app. Server-rendered pages over the EXISTING
 * engine: every route reads through existing repos and acts through existing
 * services. No second messaging system, no duplicated business logic. Mounted
 * on the same Fastify instance in both provider and deployment modes.
 *
 * M9.1 delivers the shell + owner authentication; sections fill in from M9.2.
 */

const COOKIE = 'yf_session';
const LOCALE_COOKIE = 'yf_locale';

export type WebDeps = {
  readonly catalogueClient?: NonNullable<CatalogueWebDeps['catalogueClient']>;
  readonly catalogueNow?: NonNullable<CatalogueWebDeps['catalogueNow']>;
  readonly db: Db;
  readonly sessionSecret: string;      // derived from CREDENTIAL_KEY
  readonly accessCode: string;         // owner login (env or generated)
  readonly businessId: string;         // the ONE business the environment's access code opens
  /** A1 — who may create a workspace here. Absent means 'invite'. */
  readonly signupMode?: SignupMode;
  /** G1 — how many self-serve workspaces may exist (`SIGNUP_CAP`); absent: no cap. */
  readonly signupCap?: number | null;
  /**
   * The EU, the EEA and the UK (`EU_UK_SIGNUP`, src/core/legal/transfer.ts): true only once the owner has flipped it,
   * counsel's checklist line cleared. Absent or false, a business there is held at sign-up.
   */
  readonly euUkSignupOpen?: boolean;
  /**
   * A3 — the installation's own sender. With one, a code is e-mailed when an
   * account is made and when an unknown browser signs in. WITHOUT ONE NOTHING
   * ASKS FOR A CODE: sign-up and sign-in work exactly as before, because a
   * product that demands a code it cannot send locks everyone out.
   */
  readonly systemMail?: SystemMail | null;
  /**
   * MAIL (decision 36) — the sender for mail strangers cause: sign-in codes and
   * password-reset links. The dedicated HTTPS sender with its daily caps when
   * one is set; absent, the installation's own (`systemMail`). The operator's
   * and the legal contact's mail always stay on `systemMail`.
   */
  readonly codeMail?: SystemMail | null;
  /**
   * BOT (decision 36) — the check the sign-up page draws and the route asks
   * before anything is spent. Absent: none, and open sign-up reads as invite.
   */
  readonly botCheck?: BotCheck | null;
  /** BOT (0114) — the database's limits on the door; absent (a test's app), only the process's own. */
  readonly signupGuard?: SignupGuard | null;
  readonly employeeName: string;
  /** Ignored since V1 step three (the assistant is named, never drawn); kept so callers need not change. */
  readonly avatar?: string;
  /**
   * D — how long the per-business facts (name, outreach area, setup count)
   * are remembered between look-ups. A minute in production; a test that
   * flips a switch and looks at once passes 0.
   */
  readonly factsTtlMs?: number;
  readonly provider: string;
  /**
   * Whether the outbound worker runs here and some channel can carry a message.
   * Absent, "a WhatsApp provider is selected" — the whole answer until
   * 2026-09-17. A social-only installation (Page configured, number not yet)
   * passes true while `provider` stays 'disabled'.
   */
  readonly messagingEnabled?: boolean;
  /**
   * The address named on the legal pages (`LEGAL_CONTACT_EMAIL`). Absent, the
   * pages say to write to the business from the account you used, which is
   * always true; they never show a blank where an address should be.
   */
  readonly legalContact?: string | null;
  /**
   * The person who runs Nomi until the company exists (`OPERATOR_PERSON`; the owner's decision at the Phase 4 gate,
   * 2026-10-14): each legal page says so at its top, and that "we" on it means them. Absent, it names nobody.
   */
  readonly operatorPerson?: string | null;
  /**
   * Who processes a buyer's words, and where. The privacy page states it, so it
   * is given the answer rather than repeating one — see core/legal/processors.
   */
  readonly legalFacts?: LegalFacts;
  /** M25 — the installation's real template capability, derived at boot.
   *  Absent = 'none', the fail-closed answer. */
  readonly templateState?: TemplateState;
  /**
   * The native-review gate on autonomy (core/conversation/disclosure.ts).
   * Production never passes this: it reads the product-wide flag. A test that
   * is about what the autonomy route does AFTER release passes `() => true`
   * and says so in its setup — rather than the gate being loosened for tests.
   */
  readonly autonomyReleased?: () => boolean;
  /**
   * G11 — the address buyers reach this installation at. Absent, the owner is
   * shown that a proof link cannot be sent yet rather than a path she would
   * have to assemble a host for.
   */
  readonly publicBaseUrl?: string | null;
  /**
   * Phase 5 — the hosts that are the public site (`SITE_HOSTS`, parsed). On
   * one of them `/` is the site and the app's addresses go to
   * `publicBaseUrl`. Absent or empty, no host is the site.
   */
  readonly siteHosts?: readonly string[];
  /**
   * M40.1 — the DNS lookup, injected so a test can drive it without the
   * network and so the resolver stays out of the web layer.
   */
  readonly resolveDns: import('../../outbound/dns.js').DnsLookup;
  /**
   * The `include:` mechanism her SPF record must carry — the sending provider's
   * own, when the host names one. NULL falls back to the mailbox she connected
   * (C6, `spfIncludeFor`); with neither, the check reads "cannot verify", which
   * refuses. Absence of a confirmation is not one.
   */
  readonly sendingInclude?: string | null;
  /**
   * M40.2 — the sending provider's webhook secret. ABSENT MOUNTS NO WEBHOOK:
   * an unverified endpoint that writes permanent suppressions is a way for
   * anyone to remove her buyers one address at a time.
   */
  readonly emailWebhookSecret?: string | null;
  /**
   * BILL (0117) — the payment provider: Stripe's client and its webhook secret,
   * from STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET. Absent: Billing says so,
   * no card can be saved, and /hooks/stripe does not exist.
   */
  readonly stripe?: { readonly client: StripeClient; readonly webhookSecret: string } | null;
  readonly stripeConnect?: {readonly config:ConnectConfig;readonly client:ConnectClient}|null;
  readonly kickStripePayments?: (businessId:string)=>Promise<void>;
  /**
   * G3 — the WhatsApp number this installation is configured with (Meta's
   * phone number id), or null when there is none. It is what "Connect this
   * number" connects: taken from the host's validated configuration, never
   * from anything a request supplies.
   */
  readonly connectableNumber?: string | null;
  readonly secureCookie: boolean;      // Secure flag (prod = true)
  /** S7 — the business's chat page (/chat/:key): its message, stored once and queued as a webhook's. Absent: no chat pages here. */
  readonly chatIngest?: WebChatDeps['ingest'];
  /** S7 — Nomi's Telegram bot, where this host has it (its public name, for each business's start link). */
  readonly telegramBot?: { readonly username: string };
  /** Block G (0255) — Nomi's Telegram bot for the team's own groups, wherever this host has the bot (its public name). */
  readonly teamGroupsBot?: { readonly username: string };
  /**
   * The EXISTING outbound path (main.ts: boss.send(QUEUES.outbound, …)).
   * 0080 — `asks`: the question the reply asks, stamped when it leaves.
   */
  /** Audit batch 1 (B7) — in the decision's own transaction (`tx`): see `ApplyDeps.kickOutbound`. */
  readonly kickOutbound: (businessId: string, conversationId: string, reply: string, asks: PendingQuestion | null, notice: 'handoff' | 'opt_out' | null, tx: Tx, quoteId?: string | null) => Promise<void>;
  /** M16.1: the bare re-drive tick (boss.send(QUEUES.outbound, {businessId, conversationId}))
   *  so an owner takeover reply, once enqueued, is delivered by the same worker. */
  readonly kickDrive?: (businessId: string, conversationId: string) => Promise<void>;
  /** 5.4 — the drive's job in the caller's own transaction: a row queued and its job commit together, or neither. */
  readonly queueOutboundDrive?: (tx: Tx, businessId: string, conversationId: string) => Promise<void>;
  /** 0230 — a check's job: the saved cases run against the staged change `checkId`. Absent: no check, changes go live at once. */
  readonly kickCaseCheck?: (businessId: string, checkId: string) => Promise<void>;
  /** Block 3 PR 4 — the words the assistant would write now, for a person to send themselves (src/pipeline/suggestReply.ts). */
  readonly suggestReply?: (businessId: string, conversationId: string) => Promise<Suggestion>;
  /** Jury fix D9 — "Ask it as a customer": the real turn for a question the owner types, rolled back (src/pipeline/askAsCustomer.ts). */
  readonly askAsCustomer?: (businessId: string, question: string) => Promise<AskAnswer>;
  /** Jury fix J4 — the free first look: pasted messages (and products) answered by the real turn, rolled back (src/pipeline/firstLook.ts). */
  readonly firstLook?: (businessId: string, input: { readonly messages: string; readonly products: string }) => Promise<FirstLookResult>;
  /**
   * C5 — the installation's CREDENTIAL_KEY, derived, so a connector key she
   * pastes is encrypted before it touches a row. Absent: keys cannot be kept,
   * and the prospects page says so rather than storing one in the clear.
   */
  readonly credentialKey?: Buffer;
  /** C5 — builds a prospect source from her key (Apollo in production). */
  readonly prospectSourceFor?: ProspectSourceFor;
  /**
   * C6 — this installation's OAuth apps, per provider. A provider with no client
   * here shows "not set up here", never a Connect button that can only fail.
   */
  readonly oauthClients?: OAuthClients;
  /** The address this installation's own mail server sends as, when it has one. */
  readonly smtpFrom?: string | null;
  /** C9 — the Instagram account and Page this installation can connect, if any. */
  readonly instagramAccountId?: string | null;
  readonly messengerPageId?: string | null;
  /**
   * C10 — Meta's login for a business to connect its OWN Page and Instagram.
   * Absent, the Connect button posts the host's account (C9) or is absent.
   */
  readonly metaLogin?: MetaLogin | null;
  readonly metaCommentsConfigId?: string | null;
  readonly metaConnect?: MetaConnectDeps;
  /**
   * 0238 — the ads login (a second configuration, `ads_read` only) and the fetch it reads Meta with. Absent:
   * ad spend is not offered, and every one of its routes refuses.
   */
  readonly adsLogin?: AdsLogin | null;
  readonly adsFetch?: AdsFetch;
  /** 0215 — a business connects its own TikTok account (docs/TIKTOK-CHANNEL.md, surface A), where this host has the app. */
  readonly tiktokConnect?: TikTokConnectDeps;
  /** WA — Embedded Signup: a business connects its own WhatsApp number. Absent: not offered. */
  readonly waLogin?: WaLogin | null;
  /** EXT — the page reader can read a PDF (the model provider takes documents: Anthropic's does). Absent: it cannot. */
  readonly pdfReadable?: boolean;
  readonly waConnect?: WaConnectDeps;
  /** C6 — how the code exchange reaches the provider (tests pass a recording one). */
  readonly oauthFetch?: OAuthFetch;
  /** B3 — the installation's Google client for the books in Sheets (`drive.file`); absent, Sheets is not offered. */
  readonly sheetsClient?: OAuthClient;
  /** B4 — how Nomi posts to a shop's own Odoo (tests give a recorded fake); absent, the public-internet post. */
  readonly odooPost?: PublicPost;
  /** D8 — the installation's Xero client (wired only once the privacy page names Xero, D18); absent, Xero is not offered. */
  readonly xeroClient?: XeroClient;
  /** D9 — the installation's Intuit client (wired only once the privacy page names Intuit, D18); absent, QuickBooks is not offered. */
  readonly qboClient?: QboClient;
  /**
   * G13 — ask the worker to answer words a person typed for a voice note. The
   * models live in the worker; this hands it the job, and everything after is
   * the ordinary turn.
   */
  readonly kickAnswer?: (
    businessId: string, conversationId: string, messageId: string, text: string,
  ) => Promise<void>;
  /**
   * G13 — the channel's audio fetcher, so the owner can PLAY the note she is
   * being asked to correct. Absent (no provider configured) → nothing to play,
   * and the page says so.
   */
  readonly audio?: import('../../channels/whatsapp/media.js').AudioFetcher;
  /** WA — the business's own number's fetcher, when it connected one. */
  readonly audioFor?: (businessId: string) => Promise<import('../../channels/whatsapp/media.js').AudioFetcher | undefined>;
  /**
   * P3 — Practice: a practice message joins the inbound queue, on the
   * workspace's own copy, like a customer's. Absent → Practice can be read,
   * and nothing typed there is answered (the page is not offered to write in).
   */
  readonly enqueueInbound?: (job: InboundJob) => Promise<void>;
  /**
   * M37 — reads a photographed price sheet. ABSENT IS A LEGITIMATE STATE:
   * without it, photographing a page refuses honestly and says so, while
   * everything else — including image MATCHING, which is a different port —
   * keeps working.
   */
  readonly pageTranscriber?: PageTranscriber;
  /** D6 — a receipt, invoice or bill read for the books; absent, the owner drafts by hand. */
  readonly documentReader?: DocumentReader;
  /** EXT — the model extractor, for the lines a list's parser could not make a product of; absent: the button is not offered. */
  readonly catalogExtractor?: CatalogExtractor;
  /** EXT — a page of her site read into facts she ticks; absent: the form is not offered. */
  readonly pageFactsReader?: PageFactsReader;
  /** G10 — translates a draft for its owner to check; never sent. Absent: the button says so. */
  readonly draftTranslator?: DraftTranslator;
  /** H4 (jury fix) — the reply box's tools (src/advisor/rewrite.ts); never sent. Absent: the tools are not drawn. */
  readonly replyRewriter?: ReplyRewriter;
  /** The advisor batch — the advisor's pool, read-only at the server (`createReadOnlyDb`). Absent: the advisor cannot answer here. */
  readonly advisorDb?: Db;
  /** The advisor batch — the model that words the advisor's facts. Absent: the advisor cannot answer here. */
  readonly advisorModel?: AdvisorModel;
  /** 0130 — each person's own advisor history (src/advisor/memory.ts). Absent: nothing is kept here. */
  readonly advisorMemory?: AdvisorMemory;
  /** A4 (0174) — the workspaces' documents, in each one's residency. The books pages use it (A6). */
  readonly documents?: DocumentStores;
  /** 0130 — who words the advisor's answers, recorded on each kept turn. */
  readonly advisorProvider?: { readonly name: string; readonly model: string };
  /** K8 — how a store's public product list is read; the public-internet-only fetcher unless a test gives a fake store. */
  readonly storeFetcher?: StoreFetcher;
  /**
   * Block 4.4 — the requests to a Shopify store: the owner's own app reading its products, and the storefront's
   * password check. The real one (src/net/shopifyAdmin.ts) unless a test gives one that records every request. A
   * composition that fakes the store (`storeFetcher`) and not this asks no storefront anything.
   */
  readonly shopifyTransport?: ShopifyTransport;
  /** G5b — the installation's push keys and the way out to a push service; absent: no phone alerts. */
  readonly push?: PushOut | null;
  /** CH4 — where Nomi stands with Meta (`META_APP_REVIEW`); absent: the panel is not drawn. */
  readonly metaReview?: MetaReview | null;
  /**
   * The warmth run, phase 9 (V1-006) — the component gallery is served at all:
   * a page for whoever builds the product, walked by the screenshots tool on a
   * local instance (`COMPONENT_GALLERY=on`, which the run-nomi smoke script
   * sets). Absent or false — every normal installation — it is no page.
   */
  readonly componentGallery?: boolean;
  /** The Split Today preview (`SPLIT_TODAY=on`): Today drawn as the Sales and Books panels. Off, Today is what it was. */
  readonly splitToday?: boolean;
  /**
   * CC-10 — where a crashed page is written down (`app_errors`, and the
   * operator's e-mail). Absent, a crash is only logged, as before.
   */
  readonly reportError?: ReportError;
};

/**
 * NOTHING IS PUBLIC EXCEPT WHAT IS DECLARED HERE.
 *
 * ONE list, in the module that registers the routes. It used to be two — a
 * `PUBLIC` array inside `tests/integration/public-routes.test.ts` and another
 * inside `tools/list-routes.mjs`, which `verify-remote.sh` uses to probe a
 * deployed host. M40.2 added two public routes, updated the first copy, and the
 * DEPLOY failed on the second: the remote check reported `/u` answering a
 * stranger with a 404 where it wanted a redirect.
 *
 * That is the transcription defect this repo keeps paying for, and the fix is
 * the same one every time. Both consumers now read this.
 *
 * Every entry is an argument, not an exception. Adding one is a decision about
 * what a stranger may reach.
 */
export const PUBLIC_ROUTES: readonly {
  readonly method: 'GET' | 'POST'; readonly url: string; readonly why: string;
}[] = [
  { method: 'GET', url: '/', why: 'redirects to /login or /app; reveals nothing either way. On a SITE_HOSTS host it is the public site, which reads nothing and names no tenant' },
  { method: 'GET', url: '/site', why: 'Phase 5 — the public site, previewed on any host and marked noindex; reads nothing and names no tenant' },
  // The multi-page site (2026-12-04): each page at /site/<page> on any host (noindex), and at /<page> on a site host only.
  ...['inbox', 'replies', 'control', 'orders', 'copilot', 'books', 'channels', 'pricing', 'trust', 'help'].flatMap((page) => [
    { method: 'GET' as const, url: `/site/${page}`, why: 'the multi-page site: one of its pages, previewed on any host and marked noindex; fixed words, reads nothing, names no tenant' },
    { method: 'GET' as const, url: `/${page}`, why: 'the multi-page site: one of its pages on a SITE_HOSTS host; anywhere else not found. Fixed words, reads nothing, names no tenant' },
  ]),
  { method: 'GET', url: '/request', why: 'V9 (0253) — the site\'s invitation request form while sign-up is by invitation (sign-up itself when open); noindex, reads nothing, names no tenant' },
  { method: 'GET', url: '/request/sent', why: 'V9 (0253) — "Sent": a fixed page, nothing typed in its address' },
  { method: 'POST', url: '/request', why: 'V9 (0253) — keeps a request through keep_site_request: a trap field, the sign-up\'s per-caller limits and the bot check first; never signs anyone in' },
  { method: 'GET', url: '/login', why: 'the login form itself' },
  { method: 'POST', url: '/login', why: 'submitting an e-mail and password, or an access code' },
  { method: 'GET', url: '/login/set-password', why: '0078 — the one-time link tools/add-login.mjs prints: shows which e-mail it sets a password for, spends nothing' },
  { method: 'POST', url: '/login/set-password', why: '0078 — saves the password the owner chose and spends the link, once; throttled like the door' },
  { method: 'GET', url: '/login/forgot', why: 'PWR — asks which e-mail to send a link to; names no tenant; only where the installation sends system mail' },
  { method: 'POST', url: '/login/forgot', why: 'PWR — mails a one-time link (0084) if the address signs in here; the same words and the same answer time either way; throttled per caller, three links an hour per login in the database' },
  { method: 'GET', url: '/signup', why: 'A1 — how a factory gets a workspace; names no tenant, and says nothing about which e-mails have one' },
  { method: 'POST', url: '/signup', why: 'A1 — creates a tenant through provision_account only; throttled, and gated by SIGNUP_MODE' },
  { method: 'GET', url: '/verify', why: 'A3 — where the e-mailed code is typed; renders only for a browser holding the signed pending cookie, and shows the address masked' },
  { method: 'POST', url: '/verify', why: 'A3 — redeems a code: five tries and ten minutes per code, counted in the database' },
  { method: 'POST', url: '/verify/resend', why: 'A3 — a new code for the same waiting sign-up; six an hour per address, counted in the database' },
  { method: 'GET', url: '/locale', why: 'switching language before signing in' },
  { method: 'GET', url: '/payment/return', why: 'Invoice payment return information only: ignores query values, reveals no invoice or customer, and records no payment' },
  { method: 'POST', url: '/hooks/stripe/connect', why: 'Connected-account event receipt: verifies the separate raw-body signature and mode before retaining minimal event identifiers' },
  { method: 'GET', url: '/p/:token', why: 'M35 — the buyer proof link. The unguessable token IS the credential' },
  { method: 'GET', url: '/pi/:token', why: 'Phase 2c — the proforma link. The unguessable token IS the credential; it opens the one order it names, as a document' },
  /*
   * 0235 — a catalogue photo Meta fetches with no session; the token is the only key. Its guards
   * (`wa_catalogue_image_business`, `catalogueImage`, `registerCatalogueRoutes`): a 256-bit random token, compared whole;
   * only for a batch item the owner ticked, while it is published or inside its 15-minute lease (expired, revoked,
   * unticked, replaced or since changed: 404); never for a practice copy or a switched-off workspace; the bytes re-read in the
   * workspace's own tenant transaction; no session is read or set, so signed in, signed out and another workspace get
   * the same answer; `private, no-store`, `noindex`, `no-referrer`, `nosniff`. Proven in `wa-catalogue.test.ts`.
   */
  { method: 'GET', url: '/catalogue-media/:token', why: '0235 — a photo of an owner-ticked catalogue item, fetched by Meta with no session. The unguessable token IS the credential and lapses with the publication; the bytes only, the same answer to anyone' },
  { method: 'GET', url: '/inv/:token/:name', why: '0226 — an invoice as a PDF, rendered on demand for the channel that fetches it (WhatsApp, Messenger, Telegram). The unguessable token IS the credential and expires; the bytes only — no business id, no customer beyond what the invoice names' },
  { method: 'GET', url: '/media/:token/:name', why: '0247 — a file, a voice message or a GIF a person sent in a chat: the channel fetches it by this unguessable address. The bytes, their type and their name only — no conversation, no business' },
  { method: 'GET', url: '/media/:token', why: 'Phase 2d — a product photo the owner sent in a chat: Meta and WhatsApp fetch it by this unguessable address. The bytes only — no product, no business' },
  { method: 'GET', url: '/chat/:key', why: 'S7 — a business\'s chat page. The unguessable key IS the address the owner shares; it shows only this browser\'s own conversation (its cookie), and nothing while the page is off' },
  { method: 'POST', url: '/chat/:key', why: 'S7 — a message to that page, stored once and queued like a webhook\'s; throttled per caller; refused while the page is off or the workspace frozen' },
  { method: 'GET', url: '/chat/:key/widget.js', why: 'S7 — the chat button for the business\'s own site: the same script for every visitor of that page, naming only its key; it makes the visitor\'s handle in their own browser' },
  { method: 'GET', url: '/chat/:key/mark', why: 'S7 — the page\'s own newest-line mark, for this browser\'s conversation only: a number and an id, nothing said' },
  { method: 'GET', url: '/u', why: 'M40.2 — one-click unsubscribe. Renders only; the signed token is the credential' },
  { method: 'POST', url: '/u', why: 'M40.2 — one-click unsubscribe. Suppresses exactly the address the signature names' },
  { method: 'POST', url: '/hooks/email', why: 'M40.2 — provider bounce/complaint events, HMAC-verified before a byte of body is read' },
  { method: 'POST', url: '/hooks/email/inbound', why: 'C4.c — a buyer\'s reply to her e-mail, HMAC-verified; the tenant comes from the mail he quoted' },
  { method: 'GET', url: '/privacy', why: 'what is kept about the people who write in — Meta reads it before the app may go live; names no tenant' },
  { method: 'GET', url: '/data-deletion', why: 'how they have it removed — the page Meta requires beside the privacy one; names no tenant' },
  { method: 'GET', url: '/closed', why: '0126 — where an owner lands, signed out, after closing a workspace: says it was erased; reads nothing and names no tenant' },
  { method: 'GET', url: '/terms', why: 'the terms a business accepts by using this — Meta\'s Terms of Service URL; names no tenant' },
  { method: 'GET', url: '/cookies', why: 'PRE-LAUNCH item 5 — the cookie policy, the privacy page\'s own cookie section at its own address; names no tenant' },
  { method: 'GET', url: '/refunds', why: 'PRE-LAUNCH item 5 — the refund terms, linked beside the subscribe button; reads the installation\'s trial, names no tenant' },
  { method: 'GET', url: '/sw.js', why: 'G5b — the phone\'s own worker: shows an alert Nomi sent and opens the app when it is tapped. The same text for everyone; names no tenant' },
  { method: 'GET', url: '/manifest.webmanifest', why: 'G5b — what a phone needs to install the app on its home screen; names no tenant' },
  { method: 'GET', url: '/assets/icon-192.png', why: 'G5b — the app\'s home-screen icon; names no tenant' },
  { method: 'GET', url: '/assets/icon-512.png', why: 'G5b — the app\'s home-screen icon; names no tenant' },
  { method: 'GET', url: '/assets/icon-maskable-512.png', why: 'The seal (2026-10-31) — the home-screen icon a launcher may crop to its own shape; names no tenant' },
  { method: 'GET', url: '/assets/apple-touch-icon.png', why: 'The seal (2026-10-31) — the icon an iPhone puts on its home screen, at its own 180; names no tenant' },
  { method: 'GET', url: '/favicon.ico', why: 'The seal (2026-10-31) — the coin a browser asks for by name when a page names none it can draw; names no tenant' },
  { method: 'GET', url: '/assets/guide/:file', why: 'The guided path — the setup videos and their captions, recorded from the demo workspace: the same files for everyone, read from the build, never from the database; names no tenant. Only names of the folder\'s one shape are served' },
  { method: 'GET', url: '/assets/:file', why: 'V1 close-out — the stylesheets, and (CC-26) the one script, addressed by their content. The door and the public pages are drawn before anyone signs in; the same text for everyone, read from the build, never from the database; names no tenant' },
];

/** My business's address before the positioning rewrite; it redirects (below). */
export const LEGACY_BUSINESS = '/app/' + 'factory';

/** G10 — the owner's language, as the model is asked to translate into it. */
const TRANSLATE_INTO: Record<Locale, string> = { en: 'English', zh: 'Simplified Chinese', ar: 'Arabic', es: 'Spanish', fr: 'French' };

export function registerWebApp(app: FastifyInstance, deps: WebDeps): void {
  const codec = makeSessionCodec(deps.sessionSecret);

  /**
   * M37 — multipart, from the maintainers of the framework already here.
   *
   * NOT HAND-ROLLED, on purpose. A multipart parser is a parser over untrusted
   * input with a known catalogue of DoS vectors — unbounded parts, filename
   * traversal, boundary confusion — and this repo declines to hand-roll that
   * class of thing everywhere else. The five-dependency discipline is about
   * frameworks, not about a first-party parser for a framework already in use.
   *
   * EVERY LIMIT IS SET EXPLICITLY, with the inherited default named, because
   * two of them are unbounded and one is too small for the actual photograph:
   *
   *   fileSize      8 MB   RAISED. The plugin falls back to Fastify's
   *                        bodyLimit, 1 MB — smaller than a phone photo of a
   *                        page, so the feature would refuse every real one.
   *                        Set here rather than left to bodyLimit, which is a
   *                        different setting someone will change for another
   *                        reason and silently move this.
   *   files         1      NO DEFAULT — unlimited. One page per review; a
   *                        second file is a request no form of ours makes.
   *   fields        4      NO DEFAULT — unlimited. This form posts none.
   *   parts         6      Down from 1000.
   *   fieldSize     1 KB   Down from 1 MB.
   *   fieldNameSize 100    The busboy default, stated so a change is visible.
   *   headerPairs   200    Down from 2000 — part headers are three or four in
   *                        every real request.
   *
   * The filename is never used: the upload becomes base64 in memory and is
   * never written to disk, so path traversal has nothing to traverse.
   */
  void app.register(multipart, {
    limits: {
      fileSize: 8 * 1024 * 1024,
      files: 1,
      parts: 6,
      fields: 4,
      fieldSize: 1024,
      fieldNameSize: 100,
      headerPairs: 200,
    },
  });

  // Owner login posts a form; parse urlencoded bodies (dependency-free).
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' },
    (_req, body, done) => {
      try { done(null, Object.fromEntries(new URLSearchParams(body as string))); }
      catch (e) { done(e as Error, undefined); }
    });

  const sessionOf = (req: FastifyRequest): OwnerSession | null =>
    codec.verify(parseCookies(req.headers.cookie)[COOKIE], Date.now());

  /**
   * M47 — WHO is this request, for the four things only the owner may do.
   *
   * A session signed before this milestone carries no person, and that is
   * read as the OWNER — which is what it could only have been when the access
   * code was a single owner. Nobody is logged out by a deploy, and nobody is
   * silently demoted either.
   */
  const personOf = (s: OwnerSession): Person =>
    s.person ?? { id: 'owner', name: 'Owner', isOwner: true };

  /**
   * The owner-only gate. One predicate (`mayDo`), one distinction, called at
   * every route in `OWNER_ONLY` — and a test walks those routes to prove none
   * of them forgot. It refuses with a redirect and a sentence rather than a
   * 403, because a sales assistant who taps the wrong thing is not an attacker.
   */
  /**
   * J7 (rule 138) — may this session do it NOW? The owner, or a team lead on one of the lead's three things. The
   * lead is read from the person's own row each time, never from the cookie: a role the owner changes on Team holds
   * at the next tap, both ways, without anyone signing in again.
   */
  const mayNow = async (s: OwnerSession, action: OwnerOnlyAction): Promise<boolean> => {
    const p = personOf(s);
    if (p.isOwner) return true;
    if (!(LEAD_MAY as readonly string[]).includes(action)) return false;
    return mayDo({ ...p, kind: await personKindOf(s.businessId, p.id) }, action);
  };
  /** J7 — reads the whole team's report: the owner, or a team lead (read live, as `mayNow`). */
  const seesTeamNow = async (s: OwnerSession): Promise<boolean> => {
    const p = personOf(s);
    return p.isOwner || seesTeamReport({ isOwner: false, kind: await personKindOf(s.businessId, p.id) });
  };
  const ownerOnly = async (
    req: FastifyRequest, reply: FastifyReply, action: OwnerOnlyAction, back: string,
  ): Promise<OwnerSession | null> => {
    const s = sessionOf(req);
    if (!s) { await reply.redirect('/login'); return null; }
    if (!(await mayNow(s, action))) {
      // Rule 121 — a page only opened is not an action refused: say whose the page is.
      await flashTo(reply, `${back}`, req.method === 'GET' || req.method === 'HEAD' ? 'staff.pageIsOwners' : 'staff.notAllowed');
      return null;
    }
    return s;
  };

  /**
   * G9a — one cookie writer, for any cookie, by NAME. It used to write only
   * the session cookie; a second secret-bearing cookie deserves the same
   * flags, not a hand-copied set that forgets `Secure` in production.
   */
  const writeCookie = (
    reply: FastifyReply, name: string, value: string, o: { readonly path: string; readonly maxAgeSec: number },
  ) => {
    const flags = ['HttpOnly', `Path=${o.path}`, 'SameSite=Lax', `Max-Age=${o.maxAgeSec}`];
    if (deps.secureCookie) flags.push('Secure');
    reply.header('set-cookie', `${name}=${value}; ${flags.join('; ')}`);
  };
  const setCookie = (reply: FastifyReply, token: string, maxAgeSec: number) =>
    writeCookie(reply, COOKIE, token, { path: '/', maxAgeSec });

  /**
   * A1 + D5 — the one sentence after a POST, and where it now travels.
   *
   * `flashTo` replaces `reply.redirect(`${path}?flash=${t(locale, key)}`)` at
   * every route that ends in a notice. It carries the KEY, not the sentence,
   * in a signed cookie rather than the address bar — the reasons are in
   * `flash.ts`. It returns whatever `reply.redirect` returns, so a caller that
   * wrote `return reply.redirect(…)` keeps writing `return flashTo(…)`.
   *
   * `takeFlash` is the other half: read once, clear, translate in the locale
   * of the page being DRAWN rather than the one that posted.
   */
  const noticeOnNextPage = (
    reply: FastifyReply, key: MessageKey | readonly FlashPart[], params?: Record<string, string | number>, undo?: string, door?: FlashDoor,
  ): void => {
    const parts = typeof key === 'string' ? [{ key, ...(params ? { params } : {}) }] : key;
    writeCookie(reply, FLASH_COOKIE, mintFlash(deps.sessionSecret, parts, Date.now(), undo, door),
      { path: '/', maxAgeSec: Math.ceil(FLASH_TTL_MS / 1000) });
  };

  /** Phase 5 — `undo`: the thing's own `…/restore`, offered on the notice instead of asking first. */
  const flashTo = (
    reply: FastifyReply, path: string, key: MessageKey | readonly FlashPart[], params?: Record<string, string | number>, undo?: string, door?: FlashDoor,
  ): FastifyReply => {
    noticeOnNextPage(reply, key, params, undo, door);
    return reply.redirect(path);
  };

  const takeFlash = (req: FastifyRequest, reply: FastifyReply): Flash | null => {
    const raw = parseCookies(req.headers.cookie)[FLASH_COOKIE];
    if (raw === undefined) return null;
    // Cleared whether or not it verified: a token this build cannot read is
    // still a cookie that would be presented on every page after this one.
    writeCookie(reply, FLASH_COOKIE, '', { path: '/', maxAgeSec: 0 });
    return readFlash(deps.sessionSecret, raw, localeOf(req), Date.now());
  };

  /**
   * S1 — A REMOVED PERSON IS SIGNED OUT, and so is every other session of
   * someone who changed her password.
   *
   * The cookie alone kept verifying for seven days whatever happened to the
   * person it named. Every workspace request now asks whether that person still
   * works here — once a minute at most, and at once in this process after a
   * removal or a password change (the cache entry is dropped there).
   *
   * THE TWO DIRECTIONS OF FAILURE ARE DIFFERENT, as they are at the door. If
   * the question cannot be asked, the OWNER still gets in: her way into her own
   * business must not depend on a query. Anyone else is sent to sign in again,
   * cookie intact, so they are back the moment the database is.
   *
   * The environment's owner before M47 has no person row ('owner'); there is
   * nothing to look up and her code is her credential, so she is let through.
   */
  const liveness = makeLivenessCache();
  /**
   * 0243 — which sessions were signed out of. One ended here is known at once (and for good: the id is never reused);
   * one that is not is asked of the database again after a minute, as liveness is, so a sign-out handled by another
   * process is honoured within a minute and a request costs no query in the common case. A failed read is null: the
   * gate then treats it as liveness treats one (the owner through, anyone else to sign in again).
   */
  const endedSessions = (() => {
    const endedHere = new Map<string, number>();
    const notEnded = new Map<string, number>();
    const AGAIN_MS = 60_000;
    const prune = (m: Map<string, number>, now: number) => { if (m.size > 10_000) for (const [k, t] of m) if (t < now) m.delete(k); };
    return {
      async ended(sid: string, now: number): Promise<boolean> {
        if (endedHere.has(sid)) return true;
        const until = notEnded.get(sid);
        if (until !== undefined && until > now) return false;
        if (await sessionEnded(deps.db, sid)) { endedHere.set(sid, now + SESSION_TTL_MS); prune(endedHere, now); return true; }
        notEnded.set(sid, now + AGAIN_MS); prune(notEnded, now);
        return false;
      },
      async end(sid: string, expMs: number, now: number): Promise<void> {
        endedHere.set(sid, expMs); notEnded.delete(sid); prune(endedHere, now);
        await endSession(deps.db, sid, expMs);
      },
    };
  })();
  const PERSON_ID =/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  /**
   * R4 (Intuit's App Assessment, item 9) — NOTHING IS KEPT BY A BROWSER OR A PROXY unless its route says so: an
   * answer without its own cache-control is `no-store` (never merely no-cache or private). Where the deployment is
   * served over HTTPS (secure cookies), browsers are told to keep to it (HSTS, a year; subdomains not claimed).
   */
  app.addHook('onSend', async (_req, reply, payload) => {
    if (!reply.hasHeader('cache-control')) reply.header('cache-control', 'no-store');
    if (deps.secureCookie && !reply.hasHeader('strict-transport-security')) reply.header('strict-transport-security', 'max-age=31536000');
    return payload;
  });
  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/app')) return;
    const s = sessionOf(req);
    // 0243 — a session its owner signed out of is over, whoever presents a copy of the cookie: the access code's
    // owner included, who has no person row for the check below.
    if (s?.sid) {
      const ended = await endedSessions.ended(s.sid, Date.now()).catch(() => null);
      if (ended === true) {
        setCookie(reply, '', 0);
        return reply.redirect('/login');
      }
      // A failed read is not an ended session: as liveness does below, the owner goes through and anyone else is sent
      // to sign in WITH the cookie kept, so the next request after the database is back still works.
      if (ended === null && !(s.person?.isOwner ?? true)) return reply.redirect('/login');
    }
    const person = s?.person;
    if (!s || !person || !PERSON_ID.test(person.id)) return;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return;
    const key = livenessKey(s.businessId, person.id);
    const now = Date.now();
    let v = liveness.get(key, now);
    if (!v) {
      try {
        v = await readLiveness(deps.db, bid.value, person.id, true);
        liveness.set(key, v, now);
      } catch {
        if (person.isOwner) return;
        return reply.redirect('/login');
      }
    }
    if (sessionStands(v, s.pv)) return;
    setCookie(reply, '', 0);
    return reply.redirect('/login');
  });

  /**
   * Phase 5 — the site host serves the site, never the app. An app address
   * asked there goes to the same path on `PUBLIC_BASE_URL` (301; 308 for a
   * form, so a POST stays a POST), which keeps every session cookie on the
   * app's host. The S1 hook above only acts on a session cookie, which the
   * site host never sets. Without `PUBLIC_BASE_URL` it does nothing: there is
   * no other host to send anyone to.
   */
  const siteHosts = siteHostsInForce(deps.siteHosts ?? [], deps.publicBaseUrl);
  const onSiteHost = (req: FastifyRequest): boolean =>
    siteHosts.size > 0 && siteHosts.has(hostOf(req.headers.host));
  /** Phase 9 — where a public page's "Nomi" leads: the site, at `/` on its own host, `/site` on the app's. */
  const siteOf = (req: FastifyRequest): string => (onSiteHost(req) ? '/' : '/site');
  app.addHook('onRequest', async (req, reply) => {
    if (!onSiteHost(req) || !isAppPath(req.url)) return;
    const to = appAddress(deps.publicBaseUrl, req.url);
    if (!to) return;
    return reply.redirect(to, req.method === 'GET' || req.method === 'HEAD' ? 301 : 308);
  });

  /**
   * The positioning rewrite (2026-09-30) — My business lives at /app/business;
   * "factory" was the export trade's word. The old address answers for good: a
   * page load moves (301), a form posted from a page open before the change is
   * carried over with its body (308). Page addresses never move without this.
   */
  app.addHook('onRequest', async (req, reply) => {
    const u = req.url;
    if (u !== LEGACY_BUSINESS && !u.startsWith(`${LEGACY_BUSINESS}/`) && !u.startsWith(`${LEGACY_BUSINESS}?`)) return;
    return reply.redirect(`/app/business${u.slice(LEGACY_BUSINESS.length)}`,
      req.method === 'GET' || req.method === 'HEAD' ? 301 : 308);
  });
  // No page posts to these two any more. An old link lands on the page where each lives now (rule 104: the time zone
  // on Hours and closures, the currency on Currency; and a stranger, from there, on the door). An old form saves
  // nothing and is not posted again: 303, not 308.
  app.addHook('onRequest', async (req, reply) => {
    const path = req.url.split('?')[0];
    if (path !== '/app/settings/zone' && path !== '/app/settings/currency') return;
    return reply.redirect(path === '/app/settings/zone' ? HOURS_PAGE : CURRENCY_PAGE, req.method === 'GET' || req.method === 'HEAD' ? 301 : 303);
  });

  /**
   * A5.2 — the assistant's name, for this request. Every sentence that says
   * `{name}` is filled from the MAIN assistant of the signed-in business; a
   * page about one conversation narrows it to that conversation's own.
   * D — and, from the same look-up, whether the outreach area is shown and how
   * far setup has come (`workspaceFacts`). Callback-style and on preHandler on
   * purpose: the handler must run INSIDE the scope, and a scope opened before
   * the body is read is lost by the time the handler is called. A failed
   * look-up leaves the page nameless and badgeless — never an error page.
   *
   * Cached for a minute per business; every write below that can change one
   * of the three facts calls `facts.evict`, so the badge and the name never
   * lag behind the thing the owner just did.
   *
   * CC-14 — and the business's own name, which the shell leads with: read in
   * the same transaction, and forgotten with the rest when the profile is
   * saved (`/app/settings` evicts).
   */
  const facts = makeNameCache<WorkspaceFacts & { readonly business: string | null; readonly exportTrade?: boolean }>(deps.factsTtlMs);
  /**
   * B0 (0177) — the signed-in person, for the DATABASE: every tenant transaction from here to the reply says who is
   * asking (`app.viewer_id`), and the database shows an accountant no row of the sales side, whatever a route forgets.
   * Callback-style and before the facts hook, for the reason above: the handler, and every hook after this one, run
   * inside it.
   */
  /**
   * B11 (0262) — the paid calls a page or a post makes are noted in a scope of its own, and written with the spend it
   * records, split by kind of call and model (src/llm/meter.ts). Callback-style, first, for the reason above.
   */
  app.addHook('preHandler', (req, _reply, done) => {
    if (!req.url.startsWith('/app')) return done();
    metered(done);
  });
  app.addHook('preHandler', (req, _reply, done) => {
    const s = req.url.startsWith('/app') ? sessionOf(req) : null;
    if (!s) return done();
    asViewer(personOf(s).id, done);
  });
  app.addHook('preHandler', (req, _reply, done) => {
    if (!req.url.startsWith('/app')) return done();
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    if (!s || !bid || !bid.ok) return done();
    const now = Date.now();
    /**
     * The design pass — the rail's one number: how many customers need the
     * owner now (Buyers' "Needs you"). Read FRESH for every page, never from
     * the minute's cache: a count that lags is a count that lies. A page's own
     * requests (the live line's question, a post) do not need it.
     */
    // A6 — who is looking, for the mode switch the shell offers (never cached: it is this request's person).
    const who = personOf(s);
    const viewerRole = who.isOwner ? 'owner' as const : who.kind === 'accountant' ? 'accountant' as const : 'team' as const;
    const withNeeds = (f0: WorkspaceFacts & { readonly business: string | null; readonly exportTrade?: boolean }) => {
      const f = { ...f0, viewerRole, ads: adsReady() !== null,
        channelsHere: { chat: deps.chatIngest !== undefined, telegram: deps.telegramBot !== undefined, tiktok: tiktokReady() !== null },
        paymentLinks: deps.stripeConnect?.config.live === true };
      // An accountant has no "Needs you": the books' rail does not count customers, and the database shows them none.
      if (req.method !== 'GET' || req.url.startsWith('/app/live') || viewerRole === 'accountant') return withWorkspace(f, done);
      // Phase 9 (V1-163) — counted for this reader, as their "Needs you" tab is.
      // The warmth run (w4-whole-03) — and when the latest customer began to wait, for the rail's mark.
      Promise.all([
        withTenantTx(deps.db, bid.value, (tx) => readBuyerCounts(tx, personOf(s).id)),
        newestWaiting(deps.db, bid.value).catch(() => null),
        // D4 — frozen or not, read fresh like the count: a page must never say frozen after a renewal, or miss a lapse.
        withTenantTx(deps.db, bid.value, (tx) => billingHoldReason(tx)).catch(() => f.frozenWhy),
        // Jury fix E15 — the one sending mark, read fresh for the pages that show it (Today, the Inbox, a conversation).
        SENDING_PAGES.test(req.url) ? withTenantTx(deps.db, bid.value, (tx) => readSendingState(tx, bid.value)).catch(() => undefined) : undefined,
        // Jury fix IA-M7 — Books' section sidebar counts what waits on its pages, read only on Books' own pages.
        f.books && /^\/app\/books(?:[/?]|$)/.test(req.url)
          ? withTenantTx(deps.db, bid.value, (tx) => readBooksWaiting(tx, bid.value, dayKey(new Date(), f.zone ?? 'UTC'))).catch(() => undefined) : undefined,
      ]).then(
        ([c, newest, frozenWhy, sending, books]) => withWorkspace({ ...f, needsYou: c.waiting, teamHolds: c.team, needsYouAt: railMomentOf(newest?.at), frozen: frozenWhy !== null, frozenWhy,
          ...(sending ? { sending } : {}),
          ...(books ? { sideCounts: { '/app/books/invoices': books.overdue, '/app/books/bank': books.unmatched, '/app/books/spending': books.papers } } : {}) }, done),
        () => withWorkspace(f, done),
      );
    };
    const hit = facts.get(s.businessId, now);
    if (hit !== undefined) return withNeeds(hit);
    withTenantTx(deps.db, bid.value, async (tx) => ({
      ...(await workspaceFacts(tx, bid.value)),
      ...await (async()=>{const b=(await sql<{name:string|null;kind:string|null}>`select name,kind from businesses where id=${bid.value}::uuid`.execute(tx)).rows[0];return {business:b?.name??null,exportTrade:tradesForExport(b?.kind??null)};})(),
    })).then(
      // B0 — read as an accountant, the workspace's facts lack what the database keeps from them: never the cache's.
      (f) => { if (viewerRole !== 'accountant') facts.set(s.businessId, f, now); withNeeds(f); },
      () => done(),
    );
  });

  /**
   * D — the outreach area answers only where it is switched on. Hidden means
   * no route, not only no link: a page still reachable by URL is still
   * shipped. Runs after the facts hook, inside its scope; the answer is the
   * same not-found page as any wrong address.
   */
  app.addHook('preHandler', async (req, reply) => {
    // A stranger is not told what exists here: the route answers with the same
    // login redirect as every other address.
    if (req.is404) return; // Let the not-found handler draw the authenticated shell once.
    if (isOutreachRoute(req.url) && sessionOf(req) && !outreachShown()) return reply.callNotFound();
  });

  /** The business's kind, country and Moroccan identifiers: what B14's and B17's pages are shown by. */
  const kindAndCountryOf = async (bid: BusinessId) => (await withTenantTx(deps.db, bid, (tx) =>
    sql<{ kind: string | null; country: string | null; ice: string | null; taxId: string | null; rc: string | null }>`
      select kind, country, legal_ice as ice, legal_if as "taxId", legal_rc as rc from businesses where id = ${bid}::uuid`.execute(tx))).rows[0]
    ?? { kind: null, country: null, ice: null, taxId: null, rc: null };

  /**
   * Audit B14 and B17 — pages a business of another kind or country is not shown, answered like a wrong address:
   * the export trade's terms and samples (`tradesForExport`: a shop, a brand or an agency gets 404, its forms too),
   * and the Moroccan FEC and CGNC chart (`keepsMoroccanBooks`: books with no country, or another, get 404). Read only
   * on those addresses; a stranger still gets the login redirect.
   */
  app.addHook('preHandler', async (req, reply) => {
    if (req.is404) return;
    const exportRoute = isExportRoute(req.url);
    const moroccoRoute = !exportRoute && isMoroccanBooksRoute(req.url);
    if (!exportRoute && !moroccoRoute) return;
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    if (!bid?.ok) return;
    const b = await kindAndCountryOf(bid.value);
    if (exportRoute ? !tradesForExport(b.kind) : !keepsMoroccanBooks(b)) return reply.callNotFound();
  });

  /**
   * A5 (decision 12) — THE BOOKS' THREE ROLES, at every route. A books route (`BOOKS_ROUTES`) is reached only by
   * whom `booksMay` lets do its action: the owner all, the accountant see and export, staff nothing. And an
   * ACCOUNTANT reaches the books and nothing else: any other page sends them to the books, any other write is
   * refused. tests/integration/books-roles.test.ts walks every route the app registers against this.
   */
  app.addHook('preHandler', async (req, reply) => {
    if (req.is404) return;
    if (!req.url.startsWith('/app')) return;
    const s = sessionOf(req);
    if (!s) return;
    const who = personOf(s);
    const route = req.routeOptions.url;
    // A6 (0176) — where the books are off, they are not there: not found, as the outreach area is.
    // B18 — except to an accountant, whose every page leads to the books: a 404 there was a loop with no way out.
    // They land on the books' home, which says the books are off (`renderBooksOff`), and keep their own sign-in.
    // Jury fix I5 (rule 144): the switch itself answers with the books off — it is how an owner turns them on.
    if ((req.url.startsWith('/app/books') || req.url.split('?')[0]==='/app/settings/books' || req.url.startsWith('/app/settings/books/')) && req.url.split('?')[0] !== BOOKS_SWITCH_PATH && !booksShown()) {
      if (who.kind !== 'accountant') return reply.callNotFound();
      if (req.method === 'GET' && route === '/app/books') return;
      if (req.method === 'GET' || req.method === 'HEAD') return reply.redirect('/app/books');
      return flashTo(reply, '/app/books', 'books.flash.onlyBooks');
    }
    const books = booksRouteOf(req.method, route);
    if (books) {
      if (booksMay(who, books.action)) return;
      return flashTo(reply, who.kind === 'accountant' ? '/app/books' : '/app',
        who.kind === 'accountant' ? 'books.flash.postIsOwners' : 'staff.booksNotYours');
    }
    if (who.kind !== 'accountant' || ACCOUNTANT_ALSO.has(`${req.method} ${route}`)) return;
    // Rule 121 — the accountant is told why they are on the books instead of the page they opened. The home link
    // (`/app`) refuses nothing: the books are their home, so it goes there without a word.
    if (req.method === 'HEAD' || (req.method === 'GET' && req.url.split('?')[0] === '/app')) return reply.redirect('/app/books');
    if (req.method === 'GET') return flashTo(reply, '/app/books', 'books.flash.accountantPage');
    return flashTo(reply, '/app/books', 'books.flash.onlyBooks');
  });

  /**
   * D4 (the owner's decision, 2026-10-12) — FROZEN ON LAPSE: THE DASHBOARD IS
   * READ-ONLY. While the subscription is lapsed (`billing_held`, read fresh for
   * every write, never from the minute's cache), every change is refused with
   * one notice, except what must stay possible in a frozen workspace: starting
   * the subscription again; closing the workspace (or asking Nomi to) and taking
   * that back; a customer's deletion request; the owner's own password; and
   * taking someone's access away — a team member, a phone, a connection. Pages
   * still open (GET), taking a copy included. Nothing is sent or received
   * meanwhile (the send gate's `frozen`; the webhooks, the reply hook and the
   * mailbox reader drop what arrives).
   */
  const FROZEN_STILL_OPEN: readonly RegExp[] = [
    /^\/app\/settings\/billing\//,
    /^\/app\/settings\/data\/(close|delete|withdraw)$/,
    /^\/app\/conversations\/[^/]+\/deletion(\/(erase|dismiss))?$/,
    /^\/app\/settings\/account\/password$/,
    // Rule 104 — Account's one Save carries the password (and the person's own language): still theirs when frozen.
    /^\/app\/settings\/personal\/account$/,
    /^\/app\/settings\/people\/[^/]+\/remove$/,
    /^\/app\/settings\/alerts\/phone\/[^/]+\/remove$/,
    /^\/app\/connect\/(mail|meta|whatsapp)\/disconnect$/,
    // Block 6.1 — writing to Nomi for help changes nothing in the workspace; a frozen one may need it most.
    /^\/app\/help\/write$/,
  ];
  app.addHook('preHandler', async (req, reply) => {
    if (req.method === 'GET' || req.method === 'HEAD' || !req.url.startsWith('/app')) return;
    const path = req.url.split('?')[0] ?? '';
    if (FROZEN_STILL_OPEN.some((p) => p.test(path))) return;
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    if (!s || !bid || !bid.ok) return;
    const why = await withTenantTx(deps.db, bid.value, (tx) => billingHoldReason(tx));
    if (!why) return;
    const back = String(req.headers['referer'] ?? '');
    const to = (() => { try { const u = new URL(back, 'http://x'); return u.pathname.startsWith('/app') ? u.pathname : '/app'; } catch { return '/app'; } })();
    return flashTo(reply, to, why === 'trial_over' ? 'frozen.refused.trialOver' : 'frozen.refused');
  });

  // ADR-0008: locale from the owner's cookie, else Accept-Language, else 'en'.
  const localeOf = (req: FastifyRequest): Locale =>
    resolveLocale(parseCookies(req.headers.cookie)[LOCALE_COOKIE], req.headers['accept-language'] ?? null);

  /**
   * Render a full page: fills locale + path + avatar from the request/deps.
   * CC-26 — `live` is the page's live region (`liveRegion`), for the pages
   * that watch for something new while they are open.
   */
  /** The Split rail's foot: who is signed in. */
  // The owner, 2026-11-30: the face opens a profile bubble (who, their own pages, Log out), not Settings.
  const splitRail = (person: { readonly id: string; readonly name: string }, locale: Locale): { readonly me: string } => ({
    me: profileMenu(locale, person),
  });
  const page = (req: FastifyRequest, o: { title: string; active: string; bodyHtml: string; booksPath?:string; live?: string; wide?: boolean; split?: { readonly me: string } }): string => {
    const locale = localeOf(req), s = sessionOf(req), path = o.booksPath??req.url.split('?')[0]!;
    const bodyHtml = s && booksShown() && (path === '/app/books' || path.startsWith('/app/books/'))
      ? booksArea(o.bodyHtml, locale, o.booksPath??path, personOf(s))
      : s && (path === '/app/settings' || settingsGroup(path)) && path !== '/app/settings/components'
        ? settingsArea((settingsGroup(path) ? settingsPageLinks(locale,settingsGroup(path)!,path,personOf(s)) : '') + o.bodyHtml, locale, path, personOf(s))
        : s && assistantSection(path) ? assistantArea(o.bodyHtml, locale, path) : o.bodyHtml;
    // UI correction, Block 5 (check 6) — on the Books pages and their settings, every option's words are isolated on a
    // right-to-left page (an option cannot hold a <bdi>; `isolateOptions`).
    const books = /^\/app\/(?:settings\/)?books(?:\/|$)/.test(path);
    // The rail's foot names who is signed in on every page, not only Today and the Inbox (the owner, 2026-11-25).
    const me = o.split?.me ?? (s ? splitRail(personOf(s), locale).me : undefined);
    return shell({ ...o, ...(me ? { me } : {}), bodyHtml: books ? show.isolateOptions(locale, bodyHtml) : bodyHtml, locale, path: o.booksPath??req.url });
  };

  /**
   * CC-19 / A13 — the wrong address and the broken page, in her language.
   *
   * These are set on the ROOT instance, which also carries `/hooks/*` and
   * `/health` (see `mountCommandCenter` in main.ts) — so they may not simply
   * answer HTML. A caller that did not ask for HTML keeps Fastify's own JSON
   * shape, byte for byte: Meta's webhook retries, the uptime probe and every
   * integration test that reads `.json()` see exactly what they saw before.
   */
  const wantsHtml = (req: FastifyRequest): boolean =>
    String(req.headers['accept'] ?? '').includes('text/html');

  /**
   * CC-10 — a page that broke is written down (`app_errors`) and the operator
   * hears of it: the route PATTERN, never the address asked (it can carry a
   * token), never the body. Not awaited — the page answers now, whatever the
   * recorder is doing — and never allowed to throw into the error handler.
   */
  const recordCrash = (err: FastifyError, req: FastifyRequest): void => {
    if (!deps.reportError) return;
    try {
      void deps.reportError(err, 'web', {
        route: `${req.method} ${req.routeOptions?.url ?? '(no route)'}`,
        businessId: sessionOf(req)?.businessId ?? null,
      });
    } catch { /* the reporter never throws; the page must not depend on that */ }
  };

  app.setNotFoundHandler(async (req, reply) => {
    if (!wantsHtml(req)) {
      return reply.code(404).send({ message: `Route ${req.method}:${req.url} not found`, error: 'Not Found', statusCode: 404 });
    }
    // Phase 9 (V1-007) — a signed-in owner who mistyped an /app address stays
    // in the workspace: the shell, the rail, a way back. It showed the
    // signed-out door page ("Your digital employee's workspace", no rail).
    const signedIn = sessionOf(req);
    if (signedIn && (req.url === '/app' || req.url.startsWith('/app/'))) {
      const locale = localeOf(req);
      return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'error.notfound.title'), active: 'none',   // w4-whole-19 — a mistyped address is no entry's page
        bodyHtml: notFoundInside(locale),
      }));
    }
    return reply.code(404).type('text/html; charset=utf-8')
      .send(errorPage({ locale: localeOf(req), path: req.url, kind: 'notfound', signedIn: Boolean(signedIn), site: siteOf(req) }));
  });

  app.setErrorHandler(async (err: FastifyError, req, reply) => {
    // A refusal the code MEANT — a 4xx a route threw on purpose, a body over
    // the limit, a malformed multipart — is the framework's answer to give.
    // Only a genuine fault becomes the page that admits nothing.
    const status = err.statusCode ?? 500;
    if (status < 500) return reply.code(status).send(err);
    // One reference, in the log beside the reason and on the page without it.
    const reference = randomBytes(4).toString('hex');
    req.log.error({ err, reference }, 'unhandled error');
    recordCrash(err, req);
    if (!wantsHtml(req)) {
      return reply.code(500).send({ message: 'Internal Server Error', error: 'Internal Server Error', statusCode: 500 });
    }
    return reply.code(500).type('text/html; charset=utf-8')
      .send(errorPage({ locale: localeOf(req), path: req.url, kind: 'crash', reference, signedIn: Boolean(sessionOf(req)), site: siteOf(req) }));
  });

  /**
   * G9a — an owner-only PAGE. Only the POSTs were gated, so the pages behind
   * them — her floor, her people and the form that issues a way in — opened
   * for anyone signed in. Same predicate, same sentence as the POST gate,
   * sent back to where the page is reached from.
   */
  const ownerPage = (
    action: OwnerOnlyAction, active: string, back: string,
    render: (s: OwnerSession, req: FastifyRequest, reply: FastifyReply, locale: Locale) => Promise<string> | string,
  ) => async (req: FastifyRequest, reply: FastifyReply) => {
    const s = await ownerOnly(req, reply, action, back);
    if (!s) return reply;
    const locale = localeOf(req);
    const body = await render(s, req, reply, locale);
    return reply.type('text/html; charset=utf-8').send(
      page(req, { title: t(locale, `nav.${active}` as MessageKey), active, bodyHtml: body }),
    );
  };

  /**
   * G10 — would a message she sends to this buyer LEAVE? The same facts the
   * send gate reads, asked when she presses the button, because the gate runs
   * later in the worker and cannot answer her in time. Since G10 it includes
   * the buyer's own 24-hour window.
   */
  const ownerSendVerdict = async (bid: BusinessId, conversationId: string, opts: { readonly notice?: boolean } = {}) =>
    (await ownerSendWindow(bid, conversationId, opts)).verdict;
  /**
   * WA-S — the same answer, and whether it goes as the reopening template: on
   * WhatsApp, after the customer's 24 hours, a business with the template
   * APPROVED may still answer — the template goes, the words wait in the box.
   */
  const ownerSendWindow = async (bid: BusinessId, conversationId: string, opts: { readonly notice?: boolean } = {}) => {
    /**
     * 0135 — the buyer said stop on this channel. Until they write again,
     * nothing goes — the owner's own words included (the owner's decision,
     * 2026-10-10) — except the line that answers the stop (`notice`). After
     * they write, a reply may go, and never as the reopening template.
     */
    const stop = opts.notice ? null : await withTenantTx(deps.db, bid, (tx) => standingOptOut(tx, bid, conversationId));
    if (stop && !stop.repliedSince) return { verdict: 'opted_out' as const, reopening: false };
    const pre = await withTenantTx(deps.db, bid, (tx) => ownerSendFacts(tx, bid, conversationId, whatsappConfigured));
    const reopen = pre.channel === 'whatsapp'
      ? await withTenantTx(deps.db, bid, (tx) => reopenFor(tx, bid, null)).catch(() => null)
      : null;
    const templateState = reopen ? 'approved' as const : deps.templateState ?? 'none';
    /**
     * C4.c — an e-mail thread has no WhatsApp lifecycle to be in. Her answer to
     * his reply is refused only by what binds e-mail: messaging must be live
     * (the outbound worker runs only then), and the channel's own window — none,
     * for e-mail — asked through `channelSendPlan`, so an unknown channel still
     * reads as windowed. Everything else is the send gate's, at send time.
     */
    if (pre.channel !== 'whatsapp') {
      if (!messagingEnabled) return { verdict: 'not_connected' as const, reopening: false };
      return {
        verdict: channelSendPlan(pre.channel, pre.lastInboundAt, new Date(), deps.templateState ?? 'none').action
          === 'wait_for_buyer' ? 'window_closed' as const : 'ok' as const,
        reopening: false,
      };
    }
    // The worker's own plan (window.ts `channelSendPlan`): the 24 hours, and D4's seven days for the template.
    const windowAction = channelSendPlan(pre.channel, pre.lastInboundAt, new Date(), templateState).action;
    if (stop && windowAction === 'send_template') return { verdict: 'opted_out' as const, reopening: false };
    const verdict = precheckOwnerSend(pre.facts, { ...pre, windowAction });
    return { verdict, reopening: verdict === 'ok' && windowAction === 'send_template' && reopen !== null };
  };

  /**
   * Wrap an authed page: verify session or redirect to /login. A render hands
   * back its body — or its body and, CC-26, the live region it watches with.
   */
  type Drawn = string | { readonly bodyHtml: string; readonly live?: string; readonly title?: string; readonly wide?: boolean; readonly split?: { readonly me: string } };
  const authed = (active: string, render: (s: OwnerSession, req: FastifyRequest, locale: Locale, reply: FastifyReply) => Promise<Drawn> | Drawn) =>
    async (req: FastifyRequest, reply: FastifyReply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const locale = localeOf(req);
      const drawn = await render(s, req, locale, reply);
      return reply.type('text/html; charset=utf-8').send(
        page(req, { title: t(locale, `nav.${active}` as MessageKey), active, ...(typeof drawn === 'string' ? { bodyHtml: drawn } : drawn) }),
      );
    };

  // Bookmarks retain their query and browser-managed fragment. Mutations keep their existing handlers.
  const movedPage = (to: string) => async (req: FastifyRequest, reply: FastifyReply) => {
    if (!sessionOf(req)) return reply.redirect('/login');
    const target = new URL(to, 'http://localhost');
    const oldQuery = new URLSearchParams(req.url.split('?')[1] ?? '');
    for (const [key, value] of target.searchParams) oldQuery.set(key, value);
    const query = oldQuery.toString();
    return reply.redirect(target.pathname + (query ? `?${query}` : '') + target.hash, 302);
  };

  // Jury fix E12: the assistant's pages moved under /app/assistant. Pages answer with a redirect (302, as every
  // moved page here, `movedPage`), forms with 308 (method and fields kept), so a bookmark or a page drawn before the move still lands where it should.
  for (const prefix of ASSISTANT_OLD_PREFIXES) for (const url of [prefix, `${prefix}/*`]) {
    app.route({ method: ['GET', 'HEAD', 'POST'], url, handler: async (req, reply) => {
      // A stranger is sent to log in, as from every other address (M35): where a page went is not told to them.
      if (!sessionOf(req)) return reply.redirect('/login');
      const to = assistantMoved(req.url) ?? '/app/assistant';
      return reply.redirect(to, req.method === 'POST' ? 308 : 302);
    } });
  }

  const customerTool = (title: MessageKey, render: Parameters<typeof authed>[1]) =>
    authed('customers', async (s, req, locale, reply) => {
      const drawn = await render(s, req, locale, reply);
      return typeof drawn === 'string'
        ? { title: t(locale, title), bodyHtml: customerArea(drawn, locale, 'outreach') }
        : { ...drawn, title: drawn.title ?? t(locale, title), bodyHtml: customerArea(drawn.bodyHtml, locale, 'outreach') };
    });
  const customerQuery = (req: FastifyRequest) => {
    const raw = (req.query ?? {}) as Record<string, unknown>;
    const value = (key: string): string | undefined => typeof raw[key] === 'string' ? raw[key] as string : undefined;
    return Object.fromEntries(['q', 'label', 'client', 'state', 'after', 'before', 'conversation', 'from', ...CUSTOMER_FILTER_KEYS]
      .flatMap((key) => { const v = value(key); return v === undefined ? [] : [[key, v]]; })) as Partial<Record<'q'|'label'|'client'|'state'|'after'|'before'|'conversation'|'from'|(typeof CUSTOMER_FILTER_KEYS)[number], string>>;
  };
  // Presentation context only: the command still authorises its own record and keeps its original endpoint.
  // With no field, retain the exact legacy redirect (including conversation-origin order navigation).
  const customerActionHref = (req: FastifyRequest, path: string): string => {
    const from = (req.body as {from?:unknown} | undefined)?.from;
    return typeof from === 'string' ? `${path}?from=${encodeURIComponent(customerReturnHref(from))}` : path;
  };

  /**
   * PHASE 6 OF THE UI REBUILD (2026-10-02) — a form sent back: the same page
   * (status 400), the refusal under the field it is about, and what was typed
   * still in the form. Which field each refusal is about; any other refusal
   * stays a notice after a redirect, as before.
   */
  const FIELD_OF: Readonly<Record<string, string>> = {
    'forbidden.flash.empty': 'term', 'forbidden.flash.duplicate': 'term',
    'rate.flash.missing': 'rate', 'rate.flash.not_a_number': 'rate', 'rate.flash.ambiguous': 'rate', 'rate.flash.not_positive': 'rate', 'rate.flash.same_currency': 'rate',
    'closures.flash.label_missing': 'label', 'closures.flash.from_missing': 'from', 'closures.flash.not_a_date': 'from',
    'closures.flash.to_missing': 'to', 'closures.flash.ends_before_starts': 'to', 'hours.holiday.daysBad': 'to',
    'business.kind.bad.kind': 'kind', 'business.kind.bad.country': 'country', 'business.kind.bad.website': 'website',
    'terms.flash.payment_missing': 'payment', 'terms.flash.payment_too_long': 'payment', 'terms.flash.incoterm_invalid': 'incoterm',
    'samples.flash.price_missing': 'price', 'samples.flash.not_a_number': 'price', 'samples.flash.ambiguous': 'price', 'samples.flash.negative': 'price',
    // Phase 7 — the calendar's own date.
    'calendar.flash.title': 'title', 'calendar.flash.day': 'day', 'calendar.flash.time': 'from', 'calendar.flash.order': 'to',
  };
  const keptFrom = (locale: Locale, key: string, values: Record<string, unknown>): Kept | null => {
    const field = FIELD_OF[key];
    if (!field) return null;
    const typed: Record<string, string> = {};
    for (const [k, v] of Object.entries(values)) if (typeof v === 'string') typed[k] = v;
    return { values: typed, field, text: t(locale, key as MessageKey) };
  };
  /**
   * The warmth run, phase 9 (w4-settings-a-24) — a form sent back is a PAGE,
   * drawn from a POST: the request's look-up reads the rail's count for a GET
   * only, so it is read here, as fresh as any page's. Without it the rail lost
   * its waiting count, and with it the live check (`data-rail`) that brings the
   * marker and the toast while the owner corrects the form.
   */
  const sentBack = async (req: FastifyRequest, reply: FastifyReply, active: string, bodyHtml: string) => {
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    const waiting = s && bid?.ok
      ? await withTenantTx(deps.db, bid.value, (tx) => readBuyerCounts(tx, personOf(s).id)).then((c) => c.waiting, () => null)
      : null;
    return withNeedsYou(waiting, () => reply.code(400).type('text/html; charset=utf-8')
      .send(page(req, { title: t(localeOf(req), `nav.${active}` as MessageKey), active, bodyHtml })));
  };

  // ── M35 · the proof link: the ONE public page inside the app ─────────────
  //
  // No session, no login, and deliberately no way back into the app: a buyer
  // who tapped one would meet a login screen and learn there is an app here.
  // It must survive being forwarded and read on a stranger's phone.
  //
  // 404 — NEVER 403 — for unknown, revoked, or deleted. A 403 confirms the
  // quote exists, which tells whoever is guessing that they guessed right and
  // were merely unauthorised. `loadProof` returns null for every failure so
  // this handler cannot accidentally distinguish them.
  /**
   * M40.2 — bounces and complaints, from the sending provider.
   *
   * MOUNTED ONLY WHEN CONFIGURED, exactly as the WhatsApp webhook is: without a
   * shared secret there is nothing to verify a caller with, and an unverified
   * endpoint that writes permanent suppressions is a way for anyone on the
   * internet to remove her buyers one address at a time. Absent is 404.
   *
   * THE TENANT COMES FROM THE MESSAGE, NOT FROM THE URL. Each send carries the
   * same signed token its unsubscribe link uses, the provider echoes it back on
   * every event, and the webhook reads business, channel and address out of the
   * signature. One mechanism, two uses — a second scheme for the same fact is
   * a second thing to keep true.
   */
  if (deps.emailWebhookSecret) {
    /**
     * G14 — ITS OWN SCOPE, WITH ITS OWN PARSER.
     *
     * A signature is computed over the BYTES the provider sent. This route
     * re-serialised the parsed body and hashed that, which agrees with the
     * provider only by luck — key order, spacing and unicode escapes are all
     * free to differ. Worse, in live mode the Command Center is mounted on the
     * ingress app, whose JSON parser hands every route a STRING: the code then
     * hashed `JSON.stringify("{...}")` and no real event could ever verify.
     *
     * Fastify encapsulates content-type parsers in the scope that declares
     * them, so this keeps the raw body here without changing how any other
     * route is parsed, in either mode.
     */
    void app.register(async (scope) => {
      // The inherited parser first: Fastify refuses to add a second one for a
      // type already handled in the chain, and BOTH modes have one — the
      // framework's own in deployment mode, the ingress app's in live mode.
      scope.removeContentTypeParser('application/json');
      scope.addContentTypeParser('application/json', { parseAs: 'string' }, (_r, body, done) => done(null, body));
      /**
       * The raw body, when its signature is good; null when it is not. ONE
       * check for both e-mail routes: a second copy is where a timing-unsafe
       * comparison or a re-serialised body would come back.
       */
      const signedBody = (req: FastifyRequest): string | null => {
        const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
        const given = String(req.headers['x-webhook-signature'] ?? '');
        const expected = createHmac('sha256', deps.emailWebhookSecret!).update(rawBody).digest('base64url');
        const a = Buffer.from(given); const b = Buffer.from(expected);
        return a.length === b.length && timingSafeEqual(a, b) ? rawBody : null;
      };

      /**
       * C4.c — HIS ANSWER. Signed like the events route; the tenant comes from
       * the mail he quoted, never from the request (`recordEmailReply`).
       *
       * 404 on a bad signature, exactly as the events route, so the two cannot
       * be told apart from outside. 200 on everything after it, including a
       * payload that is not a mail or a thread we never sent: a provider that
       * sees an error retries, and retrying cannot make either of those true.
       * Only a failure to WRITE is an error — that one is worth a retry.
       */
      scope.post('/hooks/email/inbound', async (req, reply) => {
        const rawBody = signedBody(req);
        if (rawBody === null) return reply.code(404).send();
        let parsed: unknown;
        try { parsed = JSON.parse(rawBody); } catch { return reply.code(200).send({ ok: true }); }
        const mail = parseInboundMail(parsed);
        if (!mail) return reply.code(200).send({ ok: true });
        const r = await recordEmailReply(deps.db, mail);
        return reply.code(200).send({ ok: true, outcome: r.outcome });
      });

      scope.post('/hooks/email', async (req, reply) => {
      const rawBody = signedBody(req);
      if (rawBody === null) return reply.code(404).send();

      let parsed: unknown;
      try { parsed = JSON.parse(rawBody); } catch { return reply.code(200).send({ ok: true }); }
      const events = (parsed as { events?: unknown })?.events;
      if (!Array.isArray(events)) return reply.code(200).send({ ok: true });

      for (const raw of events) {
        // A provider that adds a null, a number or a string to the array must
        // not take the endpoint down: a 500 makes it replay a batch that has
        // already written permanent rows.
        if (typeof raw !== 'object' || raw === null) continue;
        const e = raw as { type?: unknown; permanent?: unknown; tag?: unknown; detail?: unknown };
        if (typeof e.type !== 'string' || typeof e.tag !== 'string') continue;
        const claim = claimFrom(deps.sessionSecret, e.tag);
        if (!claim) continue;
        const reason = suppressionFor({
          type: e.type,
          permanent: e.permanent === true,
          recipient: claim.identity,
          detail: typeof e.detail === 'string' ? e.detail : null,
        });
        // An event we do not recognise, or a soft bounce, does NOTHING. The
        // failure mode of guessing is a permanent suppression nobody asked for.
        if (!reason) continue;
        const bid = parseBusinessId(claim.businessId);
        if (!bid.ok) continue;
        // G14 — NORMALISED, like every other write of an identity. A provider
        // that echoes 'Ahmed@Example.COM' would otherwise write a second
        // suppression row that no send ever matches, and the address would
        // keep receiving mail it asked to stop.
        const identity = normalizeIdentity(claim.channel, claim.identity);
        if (!identity.ok) continue;
        // …and GUARDED, the way the unsubscribe page is: a tenant that no
        // longer exists must not turn one bad row into a 500 the provider
        // retries against rows that are already permanent.
        try {
          await withTenantTx(deps.db, bid.value, (tx) => suppressIdentityRow(tx, bid.value, {
            channel: claim.channel, identity: identity.value, reason,
            detail: typeof e.detail === 'string' ? e.detail.slice(0, 200) : null,
          }));
        } catch { continue; }
      }
      // Always 200 once the signature is good: a provider that gets an error
      // retries the batch, and a batch that half-succeeded would be replayed
      // against rows that are already permanent.
      return reply.code(200).send({ ok: true });
      });
    });
  }

  /**
   * M40.2 — one-click unsubscribe.
   *
   * GET RENDERS, POST ACTS, and that split is not tidiness. Mail providers,
   * link scanners and security proxies fetch every URL in a message before a
   * human sees it; a GET that unsubscribed would empty her list on delivery,
   * silently, and every suppression it wrote would be permanent.
   *
   * RFC 8058's one-click POST from the mail client lands on the same route.
   *
   * THE TOKEN IS A QUERY PARAMETER, NOT A PATH SEGMENT, and that is the router
   * rather than a preference: Fastify caps a path parameter at 100 characters
   * and these are longer. Raising the cap is a SERVER option, which every place
   * that builds an app would have to remember to set — and forgetting it would
   * turn every unsubscribe link into a 414 in production while the tests that
   * set it stayed green. A query string has no such cap and no such footgun.
   */
  // S7 (Phase 5, item 22) — the business's chat page, where the composition gives it a way in (the messaging path).
  if (deps.chatIngest) mountWebChat(app, { db: deps.db, writeCookie, ingest: deps.chatIngest, localeOf });

  app.get('/u', async (req, reply) => {
    const token = String((req.query as { t?: string }).t ?? '');
    const claim = claimFrom(deps.sessionSecret, token);
    if (!claim) return reply.code(404).type('text/html; charset=utf-8').send(notFoundPage(localeOf(req), 'unsubscribe'));
    return reply.type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(renderUnsubscribe(claim, token));
  });

  app.post('/u', async (req, reply) => {
    const token = String((req.query as { t?: string }).t ?? '')
      || String((req.body as { t?: string } | undefined)?.t ?? '');
    const claim = claimFrom(deps.sessionSecret, token);
    if (!claim) return reply.code(404).type('text/html; charset=utf-8').send(notFoundPage(localeOf(req), 'unsubscribe'));
    // The result is not shown to him. Whether the write succeeded or the
    // database was unreachable, the page he sees is the same — an error here
    // would tell a visitor something about a tenant he has no business knowing,
    // and would invite him to try again on a link that already worked.
    await applyUnsubscribe(deps.db, claim);
    return reply.type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(renderUnsubscribed(claim.locale));
  });

  app.get('/p/:token', async (req, reply) => {
    const token = String((req.params as { token: string }).token ?? '');
    const view = token.length >= 32 ? await loadProof(deps.db, token) : null;
    if (!view) return reply.code(404).type('text/html; charset=utf-8').send(notFoundPage(localeOf(req), 'proof'));
    return reply.type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(renderProof(view));
  });

  // Phase 2d (0152) — a product's photo, for the provider that delivers a sent one (and the owner's product page):
  // the bytes and their type, nothing else; 404 for every failure alike; never cached, so a removed photo is gone.
  app.get('/media/:token', async (req, reply) => {
    const token = String((req.params as { token: string }).token ?? '');
    // 0247 — or a picture a person attached in a conversation (the same address shape, another table).
    const own = /^[A-Za-z0-9_-]{32,}$/.test(token) ? await servedProductPhoto(deps.db, token) : null;
    const sent = own || !/^[A-Za-z0-9_-]{32,}$/.test(token) ? null : await servedReplyFile(deps.db, token);
    const photo = own ?? (sent && sent.kind === 'image' ? sent : null);
    if (!photo) return reply.code(404).type('text/plain; charset=utf-8').header('cache-control', 'no-store').send('Not found');
    return reply.type(photo.mediaType)
      .header('cache-control', 'no-store')
      .header('x-content-type-options', 'nosniff')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .header('content-disposition', 'inline')
      .send(photo.bytes);
  });

  // 0247 — a file, a voice message or a GIF a person sent in a conversation, for the provider that delivers it (and
  // the conversation page): the bytes, their type and their name, nothing else; 404 for every failure alike. The name
  // in the address must be the file's own, so one address is one file.
  app.get('/media/:token/:name', async (req, reply) => {
    const { token, name } = req.params as { token: string; name: string };
    const file = /^[A-Za-z0-9_-]{32,}$/.test(String(token ?? '')) ? await servedReplyFile(deps.db, token) : null;
    if (!file || file.filename !== name) return reply.code(404).type('text/plain; charset=utf-8').header('cache-control', 'no-store').send('Not found');
    return reply.type(file.mediaType)
      .header('cache-control', 'no-store')
      .header('x-content-type-options', 'nosniff')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .header('content-security-policy', "default-src 'none'; sandbox")
      .header('content-disposition', `${file.kind === 'document' ? 'attachment' : 'inline'}; filename="${file.filename}"`)
      .send(file.bytes);
  });

  // Phase 2c (0151) — the proforma as a page the customer opens: the same rules as the price link above.
  app.get('/pi/:token', async (req, reply) => {
    const token = String((req.params as { token: string }).token ?? '');
    const view = token.length >= 32 ? await loadProformaPage(deps.db, token) : null;
    if (!view) return reply.code(404).type('text/html; charset=utf-8').send(notFoundPage(localeOf(req), 'proforma'));
    return reply.type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(renderProformaPage(view));
  });

  /**
   * 0226 — the invoice's PDF, for the channel that fetches it (and for the customer who kept the address, two weeks).
   * Rendered from the invoice's rows each time; nothing is stored. Unknown, expired or erased: 404, plain, no page.
   */
  app.get('/inv/:token/:name', async (req, reply) => {
    const { token, name } = req.params as { token: string; name: string };
    const found = await resolveInvoiceLink(deps.db, token);
    const bid = found ? parseBusinessId(found.businessId) : null;
    if (!found || !bid?.ok) return reply.code(404).type('text/plain; charset=utf-8').header('cache-control', 'no-store').send('Not found');
    const view = await withTenantTx(deps.db, bid.value, async (tx) => invoicePdfViewOf(tx, bid.value, found.invoiceId, dayKey(new Date(), await zoneOf(tx, bid.value))));
    const bytes = view ? invoicePdf(view) : null;
    if (!view || !bytes || decodeURIComponent(name) !== invoicePdfFilename(view.key)) {
      return reply.code(404).type('text/plain; charset=utf-8').header('cache-control', 'no-store').send('Not found');
    }
    return reply.type('application/pdf')
      .header('content-disposition', `inline; filename="${invoicePdfFilename(view.key)}"`)
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(Buffer.from(bytes));
  });

  // The legal pages. Public and indexable — Meta fetches them before the app
  // may leave development mode, and a buyer follows them from a Page. They
  // read nothing from the database and name no tenant, so there is nothing
  // here for a stranger to probe.
  // Absent (a test that builds the app by hand), the default processor is
  // Anthropic's own API — which is what an installation with no override calls.
  // The advisor's history (§9.3) — the "who" list also names the transcriber and
  // the sign-up bot check, each only when this installation runs one: the bot
  // check from the very check the sign-up route uses, the transcriber from the
  // two variables the media ports are built from (worker/mediaPorts.ts), unless
  // the composition says otherwise.
  const legalFacts: LegalFacts = {
    transcriber: transcriberProcessor(process.env),
    ...(deps.legalFacts ?? { processor: DEFAULT_PROCESSOR, hosting: HOSTING }),
    botCheck: deps.botCheck ? { name: BOT_CHECK_WIDGET[deps.botCheck.provider].name, country: null } : null,
    // D18 (2026-11-06) — Stripe and the push services, named where this installation runs them: the deps that carry
    // their keys are built only from the variables that switch them on (main.ts).
    stripe: Boolean(deps.stripe),
    webPush: Boolean(deps.push),
  };
  app.get('/privacy', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(renderPrivacy(localeOf(req), deps.legalContact ?? null, legalFacts, siteOf(req), deps.operatorPerson ?? null)));
  app.get('/data-deletion', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(renderDataDeletion(localeOf(req), deps.legalContact ?? null, legalFacts, siteOf(req), deps.operatorPerson ?? null)));
  app.get('/terms', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(renderLegalTerms(localeOf(req), deps.legalContact ?? null, siteOf(req), deps.operatorPerson ?? null)));
  app.get('/cookies', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(renderCookies(localeOf(req), deps.legalContact ?? null, legalFacts, siteOf(req), deps.operatorPerson ?? null)));
  // The refund terms: the trial clause only while a self-serve trial is set. A database that does not answer leaves
  // the clause out — the page then promises less, never something nobody is given.
  app.get('/refunds', async (req, reply) => {
    let trialDays: number | null = null;
    try { trialDays = await selfServeTrialDays(deps.db); } catch (e) { req.log.warn({ err: e }, 'refunds: the trial could not be read'); }
    return reply.type('text/html; charset=utf-8').send(renderRefunds(localeOf(req), deps.legalContact ?? null, { trialDays }, siteOf(req), deps.operatorPerson ?? null));
  });
  // 0126 — after a workspace is closed: signed out, and told what happened. Reads nothing.
  app.get('/closed', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(renderClosed(localeOf(req), siteOf(req))));

  // ── The stylesheets (V1 close-out) and the one script (CC-26) ───────────
  // Named by their content, so this build's own address is kept by a browser
  // for good; an address from an earlier build gets this build's text, not
  // kept. Anything else is not found. Public: the door needs its rules before
  // anyone has signed in, and they are the same text for everyone.
  // G5b — what a phone needs to hold Nomi: its worker (never cached, so a new
  // build's replaces it), the install manifest, and the home-screen icons.
  app.get('/sw.js', async (_req, reply) => reply
    .header('cache-control', 'no-cache').header('x-content-type-options', 'nosniff')
    .header('service-worker-allowed', '/').type('text/javascript; charset=utf-8').send(SERVICE_WORKER));
  app.get('/manifest.webmanifest', async (_req, reply) => reply
    .header('cache-control', 'public, max-age=3600').type('application/manifest+json').send(appManifest()));
  const ICON_FILES = { 'icon-192': '192', 'icon-512': '512', 'icon-maskable-512': 'maskable-512', 'apple-touch-icon': 'apple-touch' } as const;
  for (const [file, key] of Object.entries(ICON_FILES)) {
    app.get(`/assets/${file}.png`, async (_req, reply) => reply
      .header('cache-control', 'public, max-age=86400').header('x-content-type-options', 'nosniff').type('image/png').send(APP_ICONS[key]));
  }
  app.get('/favicon.ico', async (_req, reply) => reply
    .header('cache-control', 'public, max-age=86400').header('x-content-type-options', 'nosniff').type('image/x-icon').send(FAVICON_ICO));
  /**
   * THE WARMTH RUN (2026-10-03) — a customer's photo, as kept (0123). Signed
   * in, and under the business's row security: another business's customer is
   * a 404 like a missing one. The address carries the photo's version, so the
   * browser keeps it for good and asks again only when it changes. Only the
   * four picture types the job keeps are ever served, and never sniffed.
   */
  app.get('/app/faces/:clientId', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.code(404).send();
    const kept = await withTenantTx(deps.db, bid.value, (tx) => keptFace(tx, (req.params as { clientId: string }).clientId)).catch(() => null);
    if (!kept) return reply.code(404).header('cache-control', 'private, no-store').send();
    const asked = String((req.query as { v?: string } | undefined)?.v ?? '');
    return reply.header('cache-control', asked === kept.version ? 'private, max-age=31536000, immutable' : 'private, no-cache')
      .header('x-content-type-options', 'nosniff').header('content-disposition', 'inline')
      .type(kept.type).send(kept.bytes);
  });
  app.get('/assets/:file', async (req, reply) => {
    const found = assetAt((req.params as { file: string }).file);
    if (!found) return reply.callNotFound();
    return reply
      .header('cache-control', found.current ? 'public, max-age=31536000, immutable' : 'no-cache')
      .header('x-content-type-options', 'nosniff')
      .type(found.type)
      .send(found.body);
  });

  // ── Auth ────────────────────────────────────────────────────────────────
  // Phase 5 — on a site host, `/` is the site; everywhere else it is the door.
  // SITE (opening step 4) — the button is sign-up only while sign-up is open
  // in force, asked as the door asks it, on every request.
  const siteInput = async (req: FastifyRequest, path: '/' | '/site', noindex: boolean): Promise<SiteInput> => ({
    locale: localeOf(req), path, noindex, contact: deps.legalContact ?? null,
    signIn: (onSiteHost(req) ? appAddress(deps.publicBaseUrl, '/login') : null) ?? '/login',
    signUp: (await signupModeNow()) === 'open'
      ? (onSiteHost(req) ? appAddress(deps.publicBaseUrl, '/signup') : null) ?? '/signup' : null,
    // V9 — otherwise the button opens the request form, on the same host as the page.
    request: '/request',
    // 4.1 — the price, only from the plan the operator defined from Stripe, and only where payments are switched on
    // (a card can be saved); asked on every request, like the button. No plan, no section.
    pricing: deps.stripe ? await sitePricing(deps.db) : null,
  });
  const site = async (req: FastifyRequest, path: '/' | '/site', noindex: boolean): Promise<string> => renderSite(await siteInput(req, path, noindex));
  app.get('/', async (req, reply) =>
    onSiteHost(req)
      ? reply.type('text/html; charset=utf-8').send(await site(req, '/', false))
      : reply.redirect(sessionOf(req) ? '/app' : '/login'));
  // The same page on any host, for the owner to read before the DNS exists.
  app.get('/site', async (req, reply) =>
    reply.type('text/html; charset=utf-8').send(await site(req, '/site', true)));
  // The multi-page site (2026-12-04): every page under /site on any host, the preview; at the root on a site host.
  for (const page of SITE_SLUGS) {
    app.get(`/site/${page}`, async (req, reply) =>
      reply.type('text/html; charset=utf-8').send(renderSitePage(page, await siteInput(req, '/site', true))));
    app.get(`/${page}`, async (req, reply) => {
      if (!onSiteHost(req)) return reply.callNotFound();
      return reply.type('text/html; charset=utf-8').send(renderSitePage(page, await siteInput(req, '/', false)));
    });
  }

  // G1 — open sign-up asks every new address for a code, so it needs the
  // installation's own sender: without one, open reads as closed. BOT — and a
  // bot check before the code: without one, invite.
  const codeMail = deps.codeMail ?? deps.systemMail ?? null;
  const botCheck = deps.botCheck ?? null;
  /**
   * BOT (0114) — the operator's switch in the database, read on every request,
   * so closing sign-up takes effect at once, without a deploy. A read that
   * fails leaves the deployment's SIGNUP_MODE: it opens nothing the database
   * would not also have to write (a code, a workspace).
   */
  const signupModeNow = async (): Promise<SignupMode> => {
    const set = await signupModeSet(deps.db).catch(() => null);
    return signupModeInForce(set, deps.signupMode ?? 'invite', { mail: Boolean(codeMail), botCheck: Boolean(botCheck) });
  };
  const botWidget = botCheck ? { ...BOT_CHECK_WIDGET[botCheck.provider], siteKey: botCheck.siteKey } : null;
  /** G1 — the operator hears of each sign-up at once (the daily digest is the worker's). */
  const toldOfSignup = (businessId: string) => {
    if (!deps.systemMail) return;
    void notifyOperatorOfSignup({ db: deps.db, mail: deps.systemMail }, deps.businessId, businessId).catch(() => undefined);
  };
  // The second line of defence; the first is the per-login lock in the database.
  const loginThrottle = makeThrottle({ max: 20, windowMs: 5 * 60_000 });
  /**
   * Audit batch 3 (B11, 2026-10-30) — FIVE WRONG TRIES LOCK AN ADDRESS FOR THE CALLER WHO MADE THEM, whether or not it
   * signs in here. The lock answered 429 only for a real login (an unknown address kept answering 401), so five tries
   * told anyone which addresses exist — and any stranger could lock the owner out for fifteen minutes. Counted per
   * caller and address, in memory, the same for every address: "locked" says nothing about the address, and binds
   * only the caller who earned it.
   */
  const signInFailures = makeThrottle({ max: 5, windowMs: 15 * 60_000 });
  /**
   * PWR — the door can e-mail a link only where the installation sends system
   * mail, and (PWR2) knows its own address: the link in the mail must be
   * whole, and it is never built from the request's Host header, which the
   * asker writes.
   */
  const recoveryOn = Boolean(codeMail) && Boolean(deps.publicBaseUrl);
  /**
   * PWR2 — "Forgot your password?" is on the door wherever it leads somewhere:
   * a link by e-mail, or else the page that says who sets a new password.
   */
  const forgotOnDoor = recoveryOn || Boolean(deps.legalContact);
  const signupThrottle = makeThrottle({ max: 5, windowMs: 60 * 60_000 });
  const callerOf = (req: FastifyRequest): string => callerKey(req.headers['x-forwarded-for'], req.ip);
  const html = (reply: FastifyReply, code: number, body: string) =>
    reply.code(code).type('text/html; charset=utf-8').send(body);
  /**
   * V9 (0253) — THE TRIAL REQUEST, while sign-up is by invitation. Open sign-up sends the visitor to sign-up instead.
   * POST only: nothing typed is ever in an address. Robot-checked three ways — the bot check where one is configured,
   * a field a person never fills (a filled one is thanked and dropped), and the sign-up's per-caller limits — then kept
   * and told to the operator by e-mail. "Sent" is its own address, so a reload sends nothing twice.
   */
  const siteHome = (req: FastifyRequest): string => (onSiteHost(req) ? '/' : '/site');
  const siteSignIn = (req: FastifyRequest): string => (onSiteHost(req) ? appAddress(deps.publicBaseUrl, '/login') : null) ?? '/login';
  const signUpAddress = (req: FastifyRequest): string => (onSiteHost(req) ? appAddress(deps.publicBaseUrl, '/signup') : null) ?? '/signup';
  app.get('/request', async (req, reply) => {
    if ((await signupModeNow()) === 'open') return reply.redirect(signUpAddress(req), 303);
    return html(reply, 200, renderRequestPage({ home: siteHome(req), signIn: siteSignIn(req), botCheck: botWidget }));
  });
  app.get('/request/sent', async (req, reply) =>
    html(reply, 200, renderRequestSent({ home: siteHome(req), signIn: siteSignIn(req) })));
  app.post('/request', async (req, reply) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string, max: number) => String(b[k] ?? '').trim().slice(0, max);
    const values: RequestValues = { email: str('email', 254), business: str('business', 120), sells: str('sells', 300), channels: str('channels', 200) };
    const again = (code: number, error: RequestError) =>
      html(reply, code, renderRequestPage({ home: siteHome(req), signIn: siteSignIn(req), botCheck: botWidget, values, error }));
    if (str('hp_leave_empty', 200)) return reply.redirect('/request/sent', 303);
    if (!signupThrottle.allow(callerOf(req), Date.now())) return again(429, 'slow');
    if (deps.signupGuard && !(await claimSignupThrottle(deps.db, 'caller', callerOf(req), deps.signupGuard.attemptsPerCaller).catch(() => false))) {
      return again(429, 'slow');
    }
    const wrong = checkRequest(values);
    if (wrong) return again(400, wrong);
    if (botCheck && !(await botCheck.verify(String(b[BOT_CHECK_WIDGET[botCheck.provider].field] ?? ''), callerOf(req)))) return again(400, 'robot');
    const kept = { email: values.email.toLowerCase(), business: values.business, sells: values.sells || null, channels: values.channels || null };
    let id: string;
    try {
      id = await keepSiteRequest(deps.db, kept);
    } catch {
      return again(503, 'failed');
    }
    // Told to the operator by e-mail; marked when it left. Where no mail goes (none configured, no owner sign-in, a
    // refusal), the request stays untold for `tools/site-requests.mjs`, and the operator hears of it as an error.
    const untold = (why: string): void => {
      if (!deps.reportError) return;
      const e = new Error(`a trial request from the site was kept but not e-mailed (${why}); run tools/site-requests.mjs`);
      e.name = 'SiteRequestUntold';
      void deps.reportError(e, 'web', { route: 'POST /request' }).catch(() => undefined);
    };
    if (!deps.systemMail) untold('no system mail');
    else {
      void notifyOperatorOfSiteRequest({ db: deps.db, mail: deps.systemMail }, deps.businessId, kept)
        .then(async (r) => { if (r === 'sent') await markSiteRequestTold(deps.db, id); else untold(r); })
        .catch(() => untold('failed'));
    }
    return reply.redirect('/request/sent', 303);
  });
  /** The language chosen before signing in, for a year (the switcher's `/locale` and the reset link's `l`). */
  const setLocaleCookie = (reply: FastifyReply, l: Locale): void => {
    const flags = ['Path=/', 'SameSite=Lax', 'Max-Age=31536000'];
    if (deps.secureCookie) flags.push('Secure');
    reply.header('set-cookie', `${LOCALE_COOKIE}=${l}; ${flags.join('; ')}`);
  };
  /**
   * PWR2 — a reset or "password changed" mail that could not leave is written
   * down (`app_errors`) and the operator hears of it. The door said "on its
   * way" whatever happened — it must, or it would tell a stranger which
   * addresses sign in here — so nobody else would ever know. Kept: the
   * transport's own phrase with any address taken out; never the link.
   */
  const reportDoorMail = (what: 'recovery' | 'password_changed', error: string): void => {
    if (!deps.reportError) return;
    const reason = error.replace(/[^\s@<>"']+@[^\s@<>"']+/g, '<address>').slice(0, 300);
    const e = new Error(`${what} mail could not be sent: ${reason}`);
    // Two names, so the two are two rows (one fingerprint each), not one that hides the other.
    e.name = what === 'recovery' ? 'RecoveryMailFailed' : 'PasswordChangedMailFailed';
    void deps.reportError(e, 'web', { route: what === 'recovery' ? 'POST /login/forgot' : 'POST /login/set-password' })
      .catch(() => undefined);
  };
  /**
   * Opens a session. `pv` is WHICH password it was opened with (S1) — read
   * back from the row, so a later change can end this session by no longer
   * matching it. An access code has no password and passes none.
   */
  const passwordVersionOf = async (businessId: string, personId: string): Promise<number | undefined> => {
    const bid = parseBusinessId(businessId);
    if (!bid.ok) return undefined;
    return (await readLiveness(deps.db, bid.value, personId).catch(() => null))?.passwordChangedAt ?? undefined;
  };
  const signIn = async (reply: FastifyReply, businessId: string, person: NonNullable<OwnerSession['person']>, next = '/app', pv?: number) => {
    // A5 (0175) — the person's kind, read at the door from their own row, signed into the session: an accountant's
    // session reaches the books and nothing else, and lands there. The kind never changes (0175), so it never goes stale.
    const kind = await personKindOf(businessId, person.id);
    const who = kind === 'accountant' ? { ...person, kind } : person;
    setCookie(reply, codec.sign({ businessId, exp: Date.now() + SESSION_TTL_MS, person: who, ...(pv === undefined ? {} : { pv }) }),
      Math.floor(SESSION_TTL_MS / 1000));
    return reply.redirect(kind === 'accountant' ? '/app/books' : next);
  };
  const personKindOf = async (businessId: string, personId: string): Promise<'team' | 'lead' | 'accountant'> => {
    const bid = parseBusinessId(businessId);
    if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(personId)) return 'team';
    return withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ kind: 'team' | 'lead' | 'accountant' }>`
      select kind from people where id = ${personId}::uuid`.execute(tx)).rows[0]?.kind ?? 'team');
  };

  app.get('/login', async (req, reply) => {
    if (sessionOf(req)) return reply.redirect('/app');
    const signupMode = await signupModeNow();
    return reply.type('text/html; charset=utf-8').send(
      loginPage({ locale: localeOf(req), path: req.url, signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor,
        withCode: (req.query as { with?: string }).with === 'code' }));
  });

  /**
   * A1 — a factory makes its own workspace.
   *
   * The page never says whether an address has an account before she submits,
   * and after she does it says so only about the address SHE typed — which she
   * could learn by trying to sign in anyway. The tenant is made by one definer
   * function (0055); this route cannot insert a business any other way.
   */
  /*
   * AGE — jury fix J1 (2026-12-07): the age is one tick, "I am 18 or older" (`adult`), refused by name when left
   * empty. There is no number to change any more, so the day-long "told" cookie that held an under-age answer went
   * with it (`yf_age_told`).
   */
  /**
   * Phase 1 (0148) — TRIAL-ABUSE SCORING. This browser's sign-up cookie: a random id, kept 180 days, sent only to
   * the sign-up form. It is how a second workspace from the same browser is seen; it is kept only as a one-way code.
   */
  const SIGNUP_COOKIE = 'yf_signup';
  /**
   * The score is one of the database's limits on the door, so it runs where they do: the production composition
   * (`signupGuard`, main.ts). A test's app without them — one that signs many up from one address on purpose —
   * is not scored, as it is not throttled.
   */
  const scoring = Boolean(deps.signupGuard);
  const signupDeviceOf = (req: FastifyRequest): string | undefined => parseCookies(req.headers.cookie)[SIGNUP_COOKIE];
  const keepSignupDevice = (req: FastifyRequest, reply: FastifyReply): void => {
    // 180 days, the marks' own window (SIGNUP_MARK_DAYS), written out so the cookie table's reader checks it.
    if (!signupDeviceOf(req)) writeCookie(reply, SIGNUP_COOKIE, newSignupDeviceId(), { path: '/signup', maxAgeSec: 15552000 });
  };
  /** A sign-up that scored high is refused, said plainly, with the way to a person — never a silent block. */
  const riskRefusal = (reply: FastifyReply, locale: Locale) =>
    html(reply, 403, signupPage({ locale, path: '/signup', mode: 'open', passwordMin: PASSWORD_MIN, contact: deps.legalContact ?? null, riskRefused: true }));
  /**
   * A business in the EU, the EEA or the UK waits until counsel confirms how its customers' data may leave
   * (src/core/legal/transfer.ts): said plainly, with the way to a person, and nothing it typed is kept.
   */
  const transferHeld = (country: string): boolean => signupHeldForTransfer(country, deps.euUkSignupOpen === true);
  const transferRefusal = (reply: FastifyReply, locale: Locale, mode: SignupMode) =>
    html(reply, 403, signupPage({ locale, path: '/signup', mode, passwordMin: PASSWORD_MIN, contact: deps.legalContact ?? null, transferHeld: true }));
  app.get('/signup', async (req, reply) => {
    if (sessionOf(req)) return reply.redirect('/app');
    const signupMode = await signupModeNow();
    if (scoring && signupMode !== 'closed') keepSignupDevice(req, reply);
    const invite = String((req.query as { invite?: string }).invite ?? '').trim().slice(0, 64);
    return html(reply, 200, signupPage({
      locale: localeOf(req), path: req.url, mode: signupMode, passwordMin: PASSWORD_MIN,
      contact: deps.legalContact ?? null, values: { invite }, botCheck: botWidget,
    }));
  });

  app.post('/signup', async (req, reply) => {
    const locale = localeOf(req);
    const signupMode = await signupModeNow();
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    // One name per box (`channel_whatsapp`), like the languages on her profile:
    // this app's form reader keeps the LAST of a repeated name, so a shared
    // name would silently keep one tick and drop the rest.
    const raw = {
      factory: String(b['factory'] ?? ''), name: String(b['name'] ?? ''), email: String(b['email'] ?? ''),
      password: String(b['password'] ?? ''), invite: String(b['invite'] ?? ''),
      kind: String(b['kind'] ?? ''), sells: String(b['sells'] ?? ''), country: String(b['country'] ?? ''),
      website: String(b['website'] ?? ''), teamSize: String(b['teamSize'] ?? ''),
      // The zone box of the country chosen (zone_<country>, layout.ts FOLLOW_CSS); `zone` from an older page.
      zone: String(b[`zone_${String(b['country'] ?? '').trim().toUpperCase()}`] || b['zone'] || ''),
      currency: String(b['currency'] ?? ''), terms: String(b['terms'] ?? ''), adult: String(b['adult'] ?? ''),
      channels: Object.keys(b).filter((k) => k.startsWith('channel_') && b[k] !== undefined).map((k) => k.slice('channel_'.length)).slice(0, 12),
    };
    const again = (code: number, extra: { problems?: Partial<Record<SignupField, string>>; error?: string }) =>
      html(reply, code, signupPage({
        locale, path: '/signup', mode: signupMode, passwordMin: PASSWORD_MIN, contact: deps.legalContact ?? null, botCheck: botWidget,
        values: {
          factory: raw.factory, name: raw.name, email: raw.email, invite: raw.invite, kind: raw.kind, sells: raw.sells,
          country: raw.country.toUpperCase(), website: raw.website, teamSize: raw.teamSize, channels: raw.channels, zone: raw.zone,
          currency: raw.currency, terms: raw.terms === 'on', adult: raw.adult === 'on',
        }, ...extra,
      }));
    if (signupMode === 'closed') return again(403, {});
    if (!signupThrottle.allow(callerOf(req), Date.now())) return again(429, { error: t(locale, 'signup.error.slow') });
    // BOT (0114) — the same limit in the database: it survives a deploy and is
    // shared by every process. A database that cannot count refuses the try.
    if (deps.signupGuard && !(await claimSignupThrottle(deps.db, 'caller', callerOf(req), deps.signupGuard.attemptsPerCaller).catch(() => false))) {
      return again(429, { error: t(locale, 'signup.error.slow') });
    }

    const v = validateSignup(raw, { mode: signupMode, passwordMin: PASSWORD_MIN, passwordMax: PASSWORD_MAX });
    // The EU, the EEA and the UK — held before anything is spent or sent, and before she is asked anything more
    // (a zone, a currency) for a workspace that cannot open.
    if (transferHeld(canonicalCountry(raw.country.trim().toUpperCase()))) return transferRefusal(reply, locale, signupMode);
    if (!v.ok) {
      const sentence = (p: SignupProblem): string => t(locale, `signup.problem.${p}` as MessageKey, { n: PASSWORD_MIN });
      const problems: Partial<Record<SignupField, string>> = {};
      for (const [field, p] of Object.entries(v.problems) as [SignupField, SignupProblem][]) problems[field] = sentence(p);
      return again(400, { problems });
    }
    // BOT — a person, not a script, before anything is spent: the provider's
    // answer for the token the widget put in the form. Every mode, when the
    // installation has a check; a provider that does not answer is a refusal.
    if (botCheck && !(await botCheck.verify(String(b[BOT_CHECK_WIDGET[botCheck.provider].field] ?? ''), callerOf(req)))) {
      return again(400, { error: t(locale, 'signup.error.botcheck') });
    }
    // Checked BEFORE the slow hash is spent, so a bad ticket costs nothing.
    if (signupMode === 'invite' && !(await inviteIsOpen(deps.db, v.value.invite!).catch(() => false))) {
      return again(400, { error: t(locale, 'signup.error.invite_not_open') });
    }
    // G1 — the cohort cap, before a code is sent for a place there is not.
    if (deps.signupCap != null && (await selfServeCount(deps.db).catch(() => 0)) >= deps.signupCap) {
      return again(403, { error: t(locale, 'signup.error.full') });
    }
    /**
     * Phase 1 (0148) — THE SCORE, before a code is sent: what this sign-up shares with the workspaces signed up
     * before it, and how fast it comes (core/owner/signupRisk.ts). High is refused here, plainly, with a way to a
     * person; medium goes on, and its workspace needs a card and has no free trial. A sign-up the operator
     * vouched for — invite mode, or an open invitation in open mode — is scored and marked, never refused.
     * In open mode a database that cannot count refuses the try, as the throttle does.
     */
    const vouched = signupMode === 'invite'
      || (v.value.invite !== null && await inviteIsOpen(deps.db, v.value.invite).catch(() => false));
    const risk: (SignupCheck & { readonly vouched: boolean }) | null = !scoring ? null
      : await checkSignup(deps.db, signupDigests(deps.sessionSecret, {
        deviceId: signupDeviceOf(req), ip: callerOf(req), headers: req.headers, email: v.value.email,
      }), v.value.email).then((c) => ({ ...c, vouched })).catch(() => null);
    if (risk) await markSignupAttempt(deps.db, risk.digests).catch(() => undefined);
    if (scoring && !vouched && !risk) return again(503, { error: t(locale, 'signup.error.failed') });
    if (!vouched && risk?.score.tier === 'high') {
      // Which marks, never whose: the reasons and the points, nothing a person typed.
      req.log.warn({ reasons: risk.score.reasons, points: risk.score.points }, 'sign-up refused by the abuse check');
      // 0149 — counted for the operator's digest: the reasons and points only.
      await markSignupRefused(deps.db, risk.score).catch(() => undefined);
      return riskRefusal(reply, locale);
    }
    const wanted = {
      factory: v.value.factory, language: locale, ownerName: v.value.name, email: v.value.email,
      passwordHash: await hashPassword(v.value.password),
      invite: v.value.invite, inviteRequired: signupMode === 'invite',
      profile: v.value.profile, termsVersion: TERMS_VERSION, adultConfirmed: true, risk,
    };
    // A3 — with a sender, the address has to answer first.
    // Audit batch 5 (2026-10-31) — and the page never says whether it has a workspace already: the door hides which
    // addresses exist, so sign-up does too. An address that has one gets the same reply (a code waits on /verify)
    // and a mail of its own — "you already have a workspace", how to sign in, and no code. Its owner learns it;
    // a stranger learns nothing.
    if (otpOn) {
      // BOT (0114) — codes to one company's domain, by the hour.
      if (!(await domainAllows(wanted.email))) return again(429, { error: t(locale, 'verify.error.slow') });
      const taken = await lookupLogin(deps.db, wanted.email).catch(() => null);
      const sent = await sendCode(reply, locale, wanted.email, 'signup', wanted, null, taken ? {
        subject: mailT(locale, 'signup.taken.mail.subject'),
        text: mailT(locale, 'signup.taken.mail.body', { email: show.isolate(locale, wanted.email), link: `${(deps.publicBaseUrl ?? '').replace(/\/+$/, '')}/login` }),
      } : undefined);
      if (sent !== 'sent') return again(sent === 'slow' ? 429 : 502, { error: t(locale, sent === 'slow' ? 'verify.error.slow' : 'verify.error.mail') });
      return reply.redirect('/verify');
    }
    const made = await provisionAccount(deps.db, { ...wanted, cap: deps.signupCap ?? null });
    if (made.code !== 'created') {
      return again(made.code === 'failed' ? 500 : made.code === 'full' ? 403 : 400, { error: t(locale, `signup.error.${made.code}` as MessageKey) });
    }
    await markWorkspace(req, made.businessId, risk);
    toldOfSignup(made.businessId);
    noticeOnNextPage(reply, welcomeFor(risk));
    return signIn(reply, made.businessId, { id: made.personId, name: v.value.name, isOwner: true },
      // Phase 3b — a new workspace lands on the one path: Getting started, its five steps in order.
      '/app/guide', await passwordVersionOf(made.businessId, made.personId));
  });

  app.post('/login', async (req, reply) => {
    const body = (req.body ?? {}) as { code?: string; email?: string; password?: string };
    const signupMode = await signupModeNow();
    const code = String(body.code ?? '');

    /**
     * A1 — HER OWN E-MAIL AND PASSWORD, for a factory that signed itself up.
     *
     * The e-mail names the business, so nobody is asked "which factory?". An
     * unknown address spends the same slow verification a known one does and
     * gets the same sentence, so the door does not say which addresses exist.
     * A caller past its wrong tries is told to wait WITHOUT the password being
     * checked: the lock must not become an oracle that still answers
     * right-or-wrong — nor, since B11, one that says the address exists.
     */
    // Phase 9 (V1-037) — the e-mail form sends both fields, and asks the page,
    // not the browser, to say that one is empty; the code form sends neither.
    if (typeof body.email === 'string' || typeof body.password === 'string') {
      const locale = localeOf(req);
      const email = normalizeEmail(String(body.email ?? ''));
      const password = String(body.password ?? '');
      const refuse = (status: number, problem: LoginProblem) =>
        html(reply, status, loginPage({ locale, path: '/login', problem, email, signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor }));
      if (email === '') return refuse(400, 'email_missing');
      if (password === '') return refuse(400, 'password_missing');
      if (!loginThrottle.allow(callerOf(req), Date.now())) return refuse(429, 'slow');
      // B11 — a caller past its five wrong tries on this address is told to wait, before anything is looked up.
      const triesHere = `${callerOf(req)}|${email}`;
      if (signInFailures.spent(triesHere, Date.now())) return refuse(429, 'locked');
      const wrong = () => { signInFailures.allow(triesHere, Date.now()); return refuse(401, 'password'); };
      const login = await lookupLogin(deps.db, email).catch(() => null);
      if (!login) { await spendAVerification(password); return wrong(); }
      const knownDevice = isKnownDevice(deps.sessionSecret, parseCookies(req.headers.cookie)[DEVICE_COOKIE], login.loginId, Date.now());
      /*
       * B11 — THE DATABASE'S LOCK (five wrong tries from anywhere, login_record 0055) still stops guessing from many
       * callers — but only on a browser this login has never signed in from, and it is answered there exactly as a
       * wrong password (the slow check spent, the same words): it neither says the address exists nor keeps the
       * owner out of their own browser. A right password from a new browser still has the e-mailed code to pass (A3).
       */
      if (login.lockedUntil && login.lockedUntil.getTime() > Date.now() && !knownDevice) {
        await spendAVerification(password);
        return wrong();
      }
      const ok = password.length <= PASSWORD_MAX && await verifyPassword(password, login.passwordHash);
      await recordLoginAttempt(deps.db, login.loginId, ok).catch(() => undefined);
      if (!ok) return wrong();
      // A3 — the password was right. From a browser we have not seen for THIS
      // login, the address has to answer too. If the code cannot be sent she is
      // let in: a sender that is down must not lock every owner out.
      if (otpOn && !knownDevice) {
        const sent = await sendCode(reply, locale, email, 'device', null, login.loginId);
        if (sent === 'sent') return reply.redirect('/verify');
        if (sent === 'slow') return refuse(429, 'slow');
      }
      return signIn(reply, login.businessId, login.person, '/app', await passwordVersionOf(login.businessId, login.person.id));
    }

    /**
     * M47 — TWO WAYS IN, AND THE OWNER'S IS UNCHANGED.
     *
     * Her code is still the environment's, compared the way it always was, so
     * a staff table can never become a way to impersonate her and losing that
     * table cannot lock her out of her own business. Staff codes are rows.
     *
     * The owner is tried FIRST: if the same string ever matched both, hers
     * wins, and the more privileged answer is the one that does not depend on
     * a query.
     */
    let person: OwnerSession['person'];
    /**
     * EVERY CODE WAITS ITS TURN, the owner's too. A caller past the limit is told to wait BEFORE either code is
     * compared, whether the guess is right or wrong, so guessing the owner's code is as slow as guessing a staff
     * code (the IDOR audit, 2026-10-08; before it, a right guess got in at any rate). Only the tries are counted
     * (below, as before), never the owner's own sign-in: an office behind one address is not locked out by its
     * own owner. The throttle is in memory: the owner's login still depends on no query.
     */
    if (loginThrottle.spent(callerOf(req), Date.now())) {
      return html(reply, 429, loginPage({ locale: localeOf(req), path: '/login', problem: 'slow', signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor }));
    }
    if (codeMatches(code, deps.accessCode)) {
      /**
       * HER LOGIN NEVER DEPENDS ON A QUERY. The row is only her NAME; if the
       * database is unreachable, or `people` is empty, or the read throws, she
       * still gets in with the sentinel that has always meant her. A person
       * table that can lock the owner out of her own business is a worse
       * failure than an unnamed takeover.
       */
      const owner = await ownerPerson(deps.db, deps.businessId).catch(() => null);
      person = owner ?? { id: 'owner', name: 'Owner', isOwner: true };
    } else {
      /**
       * A STAFF CODE FAILS CLOSED, for the opposite reason: a code that cannot
       * be verified must not be accepted. An unreachable database means nobody
       * new gets in, which is the safe direction.
       */
      // A1 — a staff code names its OWN business (0055, person_for_code), so
      // the people a second factory adds can sign in too. It is tried against
      // the environment's business first, exactly as before, so nothing about
      // the pilot's staff depends on the new lookup.
      if (!loginThrottle.allow(callerOf(req), Date.now())) {
        return html(reply, 429, loginPage({ locale: localeOf(req), path: '/login', problem: 'slow', signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor }));
      }
      const mine = code.trim() === '' ? null
        : await personForCode(deps.db, deps.businessId, deps.sessionSecret, code).catch(() => null);
      const theirs = mine || code.trim() === '' ? null
        : await personForCodeHash(deps.db, hashCode(deps.sessionSecret, code)).catch(() => null);
      if (!mine && !theirs) {
        return reply.code(401).type('text/html; charset=utf-8')
          .send(loginPage({ locale: localeOf(req), path: '/login?with=code', error: true, signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor }));
      }
      if (theirs) return signIn(reply, theirs.businessId, theirs.person);
      person = mine!;
    }

    return signIn(reply, deps.businessId, person);
  });

  /**
   * 0078 — CHOOSE YOUR PASSWORD, from the link tools/add-login.mjs prints.
   *
   * Opening it spends nothing (a messenger drawing a preview fetches it too);
   * saving spends it, once, and sets the password the same way a password
   * change does. Then she signs in on the ordinary door with it — so a browser
   * we have not seen still answers the e-mailed code (A3), and nothing here is
   * a second way past it.
   *
   * The token is in the address, so these routes write no request line to the
   * log (`warn`), and the page asks for no referrer to be sent onward.
   */
  const quietDoor = { logLevel: 'warn' } as const;
  const setupLinkOf = async (raw: unknown): Promise<{ token: string; email: string } | null> => {
    const token = typeof raw === 'string' ? raw.trim() : '';
    if (!SETUP_TOKEN.test(token)) return null;
    const email = await setupLinkEmail(deps.db, setupTokenHash(token)).catch(() => null);
    return email ? { token, email } : null;
  };
  const setPwPage = (req: FastifyRequest, reply: FastifyReply, status: number,
    link: { token: string; email: string } | null, problem: SetPasswordProblem | null = null, locale: Locale = localeOf(req)) =>
    reply.code(status).header('referrer-policy', 'no-referrer').header('cache-control', 'no-store')
      .type('text/html; charset=utf-8')
      .send(setPasswordPage({ locale, path: '/login/set-password', passwordMin: PASSWORD_MIN,
        passwordMax: PASSWORD_MAX, link, problem, recoveryOn, contact: deps.legalContact ?? null }));

  /**
   * PWR2 — the link the page was opened with, held for this one address
   * (HttpOnly, an hour), so that switching language — through `/locale`, which
   * comes back here without the token — still finds it. The token itself stays
   * out of everything the page links to. Spent or gone, it is forgotten.
   */
  const SETLINK_COOKIE = 'yf_setlink';
  const keepSetLink = (reply: FastifyReply, token: string | null) =>
    writeCookie(reply, SETLINK_COOKIE, token ?? '', { path: '/login/set-password', maxAgeSec: token ? 3600 : 0 });

  app.get('/login/set-password', quietDoor, async (req, reply) => {
    const q = req.query as { t?: unknown; l?: unknown } | undefined;
    const held = parseCookies(req.headers.cookie)[SETLINK_COOKIE];
    const raw = q?.t !== undefined && q.t !== '' ? q.t : held;
    // No link at all is somebody at the wrong door, not a spent link: the door.
    if (raw === undefined || raw === '') return reply.redirect('/login');
    // PWR2 — the link opens in the language its mail was written in (`l`); the
    // choice is kept, as the switcher's `/locale` keeps it.
    const chosen = typeof q?.l === 'string' ? parseLocale(q.l) : null;
    if (chosen) setLocaleCookie(reply, chosen);
    const link = await setupLinkOf(raw);
    if (link) keepSetLink(reply, link.token);
    else if (held) keepSetLink(reply, null);
    return setPwPage(req, reply, link ? 200 : 404, link, null, chosen ?? localeOf(req));
  });

  app.post('/login/set-password', quietDoor, async (req, reply) => {
    const b = (req.body ?? {}) as { t?: unknown; password?: unknown; repeat?: unknown };
    const signupMode = await signupModeNow();
    if (!loginThrottle.allow(callerOf(req), Date.now())) {
      return html(reply, 429, loginPage({ locale: localeOf(req), path: '/login', problem: 'slow', signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor }));
    }
    const link = await setupLinkOf(b.t);
    if (!link) { keepSetLink(reply, null); return setPwPage(req, reply, 404, null); }
    const password = typeof b.password === 'string' ? b.password : '';
    const repeat = typeof b.repeat === 'string' ? b.repeat : '';
    // The same rules sign-up holds a password to (core/owner/signup.ts).
    const problem: SetPasswordProblem | null = password.length < PASSWORD_MIN ? 'short'
      : password.length > PASSWORD_MAX ? 'long'
      : password.trim().toLowerCase() === link.email ? 'is_email'
      : password !== repeat ? 'mismatch' : null;
    if (problem) return setPwPage(req, reply, 400, link, problem);
    const email = await spendSetupLink(deps.db, setupTokenHash(link.token), await hashPassword(password)).catch(() => null);
    keepSetLink(reply, null);
    if (!email) return setPwPage(req, reply, 404, null);
    // PWR2 — every other session of this login ends NOW: the password stamp it
    // was opened with no longer matches, and this process forgets the answer it
    // held for a minute (as a password change on Setup does).
    const who = await lookupLogin(deps.db, email).catch(() => null);
    if (who) liveness.evict(livenessKey(who.businessId, who.person.id));
    // PWR2 — and the address hears of it: if it was not the owner, they know
    // at once and can ask for a link of their own. Best effort, after the reply.
    if (recoveryOn) {
      const locale = localeOf(req);
      const base = (deps.publicBaseUrl ?? '').replace(/\/+$/, '');
      // A mail is not a page: the catalogue's plain sentence (`mailT`), the
      // address alone isolated, each address of ours bare on its own line.
      const contact = deps.legalContact ? mailT(locale, 'setpw.changed.mail.contact', { contact: show.isolate(locale, deps.legalContact) }) : '';
      void codeMail!.send({
        to: email, subject: mailT(locale, 'setpw.changed.mail.subject'),
        text: `${mailT(locale, 'setpw.changed.mail.body', { email: show.isolate(locale, email), forgot: `${base}/login/forgot` })}${contact}`,
      }).then((m) => { if (!m.ok && !refusedByCap(m)) reportDoorMail('password_changed', m.error); })
        .catch(() => reportDoorMail('password_changed', 'unreachable'));
    }
    return html(reply, 200, loginPage({
      locale: localeOf(req), path: '/login', email, notice: t(localeOf(req), 'login.passwordSet'),
      signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor,
    }));
  });

  /**
   * PWR (0084) — "E-MAIL ME A LINK". The owner who forgot the password asks
   * for a one-time link to 0078's page. The answer is the same page, sent at
   * once, whether or not the address signs in here: the token is made, stored
   * (hashed) and mailed after the reply has gone. Three links an hour per
   * login are counted in the database; five asks an hour per caller here.
   */
  const RECOVERY_MINUTES = 60;
  const recoveryThrottle = makeThrottle({ max: 5, windowMs: 60 * 60_000 });
  const forgot = (req: FastifyRequest, extra: Omit<Parameters<typeof forgotPasswordPage>[0], 'locale' | 'path' | 'minutes'> = {}) =>
    forgotPasswordPage({ locale: localeOf(req), path: '/login/forgot', minutes: RECOVERY_MINUTES,
      // PWR2 — no system mail: the page says who sets a new password, and asks for nothing.
      ...(recoveryOn ? {} : { mailOff: true, contact: deps.legalContact ?? null }), ...extra });
  app.get('/login/forgot', async (req, reply) => {
    if (!forgotOnDoor) return reply.redirect('/login');
    return html(reply, 200, forgot(req));
  });
  app.post('/login/forgot', async (req, reply) => {
    if (!forgotOnDoor) return reply.redirect('/login');
    if (!recoveryOn) return html(reply, 200, forgot(req));
    if (!recoveryThrottle.allow(callerOf(req), Date.now())) return html(reply, 429, forgot(req, { problem: 'slow' }));
    const raw = (req.body as { email?: unknown } | undefined)?.email;
    const email = normalizeEmail(typeof raw === 'string' ? raw : '');
    if (!isEmailShape(email) || email.length > 254) return html(reply, 400, forgot(req, { problem: 'email', email }));
    const locale = localeOf(req);
    const log = req.log;
    void (async () => {
      const token = randomBytes(32).toString('base64url');
      const to = await requestRecoveryLink(deps.db, email, setupTokenHash(token), RECOVERY_MINUTES).catch(() => null);
      if (!to) return;
      // PWR2 — `l`: the page opens in the language this mail is written in.
      const link = `${(deps.publicBaseUrl ?? '').replace(/\/+$/, '')}/login/set-password?t=${token}&l=${locale}`;
      const mailed = await codeMail!.send({
        to, subject: mailT(locale, 'forgot.mail.subject'),
        // PWR2 — a mail is not a page: the catalogue's plain sentence (`mailT`).
        // The address alone is isolated inside an Arabic sentence; the link
        // stays bare on its own line — a mark around it would be taken into
        // the address by a mail program that makes it a link, and spoil the token.
        text: mailT(locale, 'forgot.mail.body', { email: show.isolate(locale, to), link, minutes: RECOVERY_MINUTES }),
      }).catch(() => ({ ok: false as const, error: 'unreachable' }));
      // A fixed phrase per way tried — never the address, never the link.
      if (!mailed.ok) {
        log.warn({ reason: mailed.error }, 'recovery mail could not be sent');
        if (!refusedByCap(mailed)) reportDoorMail('recovery', mailed.error);
      }
    })();
    return html(reply, 200, forgot(req, { sent: email }));
  });

  /**
   * A3 — A CODE BY E-MAIL, when an account is made and when a browser we have
   * not seen signs in.
   *
   * What waits is in the DATABASE (0058), not in the cookie: the cookie only
   * says WHICH waiting code this browser may type, signed, for half an hour.
   * For a sign-up the row holds everything she typed and the password HASH, so
   * nothing becomes a tenant — and no invitation is spent — until the code
   * comes back. A code is never logged and never stored; only its keyed hash.
   */
  const OTP_COOKIE = 'yf_otp';
  const DEVICE_COOKIE = 'yf_dev';
  const otpOn = Boolean(codeMail);
  const verifyThrottle = makeThrottle({ max: 30, windowMs: 10 * 60_000 });
  /**
   * BOT (0114) — a sign-up code to a company's own domain counts against that
   * domain's hour; a public provider's address (one person each) does not.
   * Without the composition's guard (a test's app), nothing is counted.
   */
  const domainAllows = async (email: string): Promise<boolean> => {
    const domain = limitedDomainOf(email);
    if (!deps.signupGuard || !domain) return true;
    return claimSignupThrottle(deps.db, 'domain', domain, deps.signupGuard.codesPerDomain).catch(() => false);
  };

  type PendingSignup = {
    readonly factory: string; readonly language: string; readonly ownerName: string; readonly email: string;
    readonly passwordHash: string; readonly invite: string | null; readonly inviteRequired: boolean;
    readonly profile: Parameters<typeof provisionAccount>[1]['profile'];
    /** G1 — the terms agreed on the form; absent on a sign-up pending from before G1. */
    readonly termsVersion?: string | null;
    /** AGE — "18 or older" was ticked (J1); absent on a sign-up pending from before AGE. */
    readonly adultConfirmed?: boolean;
    /** Phase 1 (0148) — the score and its marks, written when the workspace is made; absent from before it. */
    readonly risk?: (SignupCheck & { readonly vouched: boolean }) | null;
  };
  /** Phase 1 — the workspace's marks and tier; a failure is logged, never the sign-up's undoing. */
  const markWorkspace = async (req: FastifyRequest, businessId: string, risk: PendingSignup['risk']): Promise<void> => {
    if (!risk) return;
    await markSignupWorkspace(deps.db, businessId, risk, risk.vouched)
      .catch((e: unknown) => { req.log.warn({ err: e }, 'sign-up marks could not be written'); });
  };
  /** A medium sign-up is told at once that a card comes before the first channel: no surprise later. */
  const welcomeFor = (risk: PendingSignup['risk']): MessageKey | readonly FlashPart[] =>
    risk && !risk.vouched && risk.score.tier === 'medium'
      ? [{ key: 'signup.welcome' }, { key: 'signup.welcome.card' }] : 'signup.welcome';

  /** Issues a code, mails it, and points the browser at /verify. False: tell her why not. */
  const sendCode = async (
    reply: FastifyReply, locale: Locale, email: string, purpose: OtpPurpose, payload: PendingSignup | null, loginId: string | null,
    /** Audit batch 5 — a sign-up to an address that has a workspace: the code is made as ever (the page cannot tell), never mailed. */
    instead?: { readonly subject: string; readonly text: string },
  ): Promise<'sent' | 'slow' | 'mail'> => {
    const code = newOtpCode();
    const id = await issueOtp(deps.db, {
      email, purpose, codeHash: otpHash(deps.sessionSecret, email, purpose, code), payload, loginId, ttlSeconds: OTP_TTL_SECONDS,
    }).catch(() => null);
    if (!id) return 'slow';
    const message = instead ?? { subject: t(locale, 'otp.mail.subject', { code }), text: t(locale, 'otp.mail.body', { code }) };
    const mailed = await codeMail!.send({ to: email, ...message }).catch(() => ({ ok: false as const, error: 'unreachable' }));
    // MAIL — today's caps hold: the page says to slow down, as for too many codes in an hour.
    if (refusedByCap(mailed)) return 'slow';
    if (!mailed.ok) {
      // Said in the log, because the page can only say "try again": a fixed
      // phrase or a status code per way tried — never the address or the code.
      reply.log.warn({ reason: mailed.error, purpose }, 'system mail could not be sent');
      return 'mail';
    }
    writeCookie(reply, OTP_COOKIE, mintPendingOtp(deps.sessionSecret, { id, email, purpose }, Date.now()),
      { path: '/verify', maxAgeSec: Math.floor(PENDING_TTL_MS / 1000) });
    return 'sent';
  };
  const pendingOf = (req: FastifyRequest) =>
    readPendingOtp(deps.sessionSecret, parseCookies(req.headers.cookie)[OTP_COOKIE], Date.now());
  const rememberDevice = (reply: FastifyReply, loginId: string) =>
    writeCookie(reply, DEVICE_COOKIE, mintKnownDevice(deps.sessionSecret, loginId, Date.now()),
      { path: '/', maxAgeSec: Math.floor(DEVICE_TTL_MS / 1000) });

  app.get('/verify', async (req, reply) => {
    const pending = pendingOf(req);
    if (!pending) return reply.redirect('/login');
    const notice = (req.query as { sent?: string }).sent === '1' ? t(localeOf(req), 'verify.resent') : null;
    return html(reply, 200, verifyPage({
      locale: localeOf(req), path: '/verify', maskedEmail: maskEmail(pending.email), purpose: pending.purpose, notice,
    }));
  });

  app.post('/verify', async (req, reply) => {
    const locale = localeOf(req);
    const signupMode = await signupModeNow();
    const pending = pendingOf(req);
    if (!pending) return reply.redirect('/login');
    const again = (status: number, key: MessageKey) => html(reply, status, verifyPage({
      locale, path: '/verify', maskedEmail: maskEmail(pending.email), purpose: pending.purpose, error: t(locale, key),
    }));
    if (!verifyThrottle.allow(callerOf(req), Date.now())) return again(429, 'verify.error.slow');
    const code = String((req.body as { code?: string } | undefined)?.code ?? '');
    const r = await redeemOtp(deps.db, pending.id, otpHash(deps.sessionSecret, pending.email, pending.purpose, code))
      .catch(() => ({ ok: false as const, reason: 'gone' as const }));
    if (!r.ok) return again(r.reason === 'wrong' ? 401 : 400, `verify.error.${r.reason}` as MessageKey);

    writeCookie(reply, OTP_COOKIE, '', { path: '/verify', maxAgeSec: 0 });
    if (r.purpose === 'signup') {
      const p = r.payload as PendingSignup;
      // G1 — the sign-up mode as it is NOW, not as it was when the code was
      // sent: closed refuses, and invite asks for a ticket whatever the code said.
      if (signupMode === 'closed') {
        return html(reply, 403, signupPage({ locale, path: '/signup', mode: 'closed', passwordMin: PASSWORD_MIN, contact: deps.legalContact ?? null }));
      }
      // …and the EU, the EEA and the UK as they stand NOW: a code sent before the hold opens nothing after it.
      if (transferHeld(p.profile.country)) return transferRefusal(reply, locale, signupMode);
      const made = await provisionAccount(deps.db, { ...p, inviteRequired: signupMode === 'invite', cap: deps.signupCap ?? null });
      if (made.code !== 'created') {
        // The address was taken, or the invitation spent, while the code was in her inbox.
        return html(reply, 400, signupPage({
          locale, path: '/signup', mode: signupMode, passwordMin: PASSWORD_MIN, contact: deps.legalContact ?? null, botCheck: botWidget,
          values: { factory: p.factory, name: p.ownerName, email: p.email, invite: p.invite ?? '' },
          error: t(locale, `signup.error.${made.code}` as MessageKey),
        }));
      }
      const login = await lookupLogin(deps.db, p.email).catch(() => null);
      if (login) {
        rememberDevice(reply, login.loginId);
        // PWR2 (0129) — the address answered the code: a reset link may go there.
        await markLoginEmailProven(deps.db, login.loginId).catch(() => undefined);
      }
      await markWorkspace(req, made.businessId, p.risk ?? null);
      toldOfSignup(made.businessId);
      noticeOnNextPage(reply, welcomeFor(p.risk ?? null));
      return signIn(reply, made.businessId, { id: made.personId, name: p.ownerName, isOwner: true },
        // Phase 3b — a new workspace lands on the one path: Getting started, its five steps in order.
        '/app/guide', await passwordVersionOf(made.businessId, made.personId));
    }
    // A browser we had not seen, and now have.
    const login = await lookupLogin(deps.db, r.email).catch(() => null);
    if (!login || login.loginId !== r.loginId) return reply.redirect('/login');
    rememberDevice(reply, login.loginId);
    // PWR2 (0129) — the address answered the code: a reset link may go there.
    await markLoginEmailProven(deps.db, login.loginId).catch(() => undefined);
    return signIn(reply, login.businessId, login.person, '/app', await passwordVersionOf(login.businessId, login.person.id));
  });

  app.post('/verify/resend', async (req, reply) => {
    const locale = localeOf(req);
    const pending = pendingOf(req);
    if (!pending || !otpOn) return reply.redirect('/login');
    const fail = (status: number, key: MessageKey) => html(reply, status, verifyPage({
      locale, path: '/verify', maskedEmail: maskEmail(pending.email), purpose: pending.purpose, error: t(locale, key),
    }));
    if (!verifyThrottle.allow(callerOf(req), Date.now())) return fail(429, 'verify.error.slow');
    if (pending.purpose === 'signup' && !(await domainAllows(pending.email))) return fail(429, 'verify.error.slow');
    const code = newOtpCode();
    const next = await reissueOtp(deps.db, pending.id, otpHash(deps.sessionSecret, pending.email, pending.purpose, code), OTP_TTL_SECONDS)
      .catch(() => null);
    if (!next) return fail(429, 'verify.error.slow');
    const mailed = await codeMail!.send({
      to: next.email, subject: t(locale, 'otp.mail.subject', { code }), text: t(locale, 'otp.mail.body', { code }),
    }).catch(() => ({ ok: false as const, error: 'unreachable' }));
    if (refusedByCap(mailed)) return fail(429, 'verify.error.slow');
    if (!mailed.ok) return fail(502, 'verify.error.mail');
    writeCookie(reply, OTP_COOKIE, mintPendingOtp(deps.sessionSecret, { id: next.id, email: next.email, purpose: next.purpose }, Date.now()),
      { path: '/verify', maxAgeSec: Math.floor(PENDING_TTL_MS / 1000) });
    return reply.redirect('/verify?sent=1');
  });

  /**
   * A1 — "how do I sign in?" Her own e-mail, and her own password changed only
   * against the one she has now: a session left open on a shared computer must
   * not be enough to lock her out of her own factory.
   */
  // V1 step two — every component in every state, on one page, for review by
  // eye and by the screenshot tool. Signed-in, not owner-only: OWNER_ONLY is
  // the six business actions, and a page of buttons is not one of them.
  // Phase 9 — the component gallery is a developer's page: no link reaches it
  // (phase 3), and like the machine room only the installation's own workspace
  // gets it at all. Every other owner is told there is no such page.
  // The warmth run, phase 9 (V1-006) — and only where the installation serves
  // it (`componentGallery`, a local instance's switch): on a normal one the
  // owner of the installation's own workspace is told the same.
  app.get('/app/settings/components', {
    preHandler: async (req, reply) => {
      const s = sessionOf(req);
      if (s && (deps.componentGallery !== true || s.businessId !== deps.businessId)) return reply.callNotFound();
    },
  }, authed('settings', (s, req, locale) => renderComponents(locale)));

  /**
   * BILL (0117) — Billing: where the workspace stands, the plans, the doors to
   * Stripe. Saving a card charges nothing; the subscription is made when the
   * first channel connects (the five-minute sweep), its trial running from
   * there. Owner-only: money is the owner's (rule 11).
   */
  const billingBase = (deps.publicBaseUrl ?? '').replace(/\/+$/, '');
  app.get('/app/settings/billing', ownerPage('billing', 'settings', '/app/settings/setup', async (s, req, reply, locale) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return '';
    const facts = await withTenantTx(deps.db, bid.value, async (tx) => ({
      state: await billingState(tx), plans: await plansOnOffer(tx), plan: await ownPlan(tx),
      hold: await billingHoldReason(tx), cardFirst: await cardNeeded(tx), trialEndHolds: await billingRequiredOn(tx),
      counts: (await sql<{ people: number; assistants: number }>`
        select (select count(*)::int from people where business_id = ${bid.value}::uuid and archived_at is null) as people,
               (select count(*)::int from assistants where business_id = ${bid.value}::uuid and archived_at is null) as assistants`.execute(tx)).rows[0],
    }));
    const card = (req.query as { card?: string }).card;
    // Phase 6 — back from Stripe with a card Stripe has not confirmed yet: the page watches for it.
    const confirming = card === 'saved' && !facts.state.cardSavedAt && Boolean(deps.stripe) && facts.state.billed;
    return renderBilling({
      configured: Boolean(deps.stripe), state: facts.state, plans: facts.plans, plan: facts.plan,
      people: facts.counts?.people ?? 0, assistants: facts.counts?.assistants ?? 0,
      returned: card === 'saved' || card === 'cancelled' ? card : null,
      hold: facts.hold, cardFirst: facts.cardFirst, trialEndHolds: facts.trialEndHolds,
    }, locale, takeFlash(req, reply), t(locale, 'nav.setup'))
      + (confirming ? liveRegion(locale, billingWatch(await billingMark(deps.db, bid.value), true)) : '');
  }));

  /** The plan, then Stripe's page to save a card — or, with one saved, only the plan. */
  // J3 (0263) — the owner's ceiling on the month's further customers: a whole number, or empty for none. No Stripe
  // call: the ceiling is Nomi's own rule, read by the turn's gate and the count's trigger.
  app.post(BILLING_CEILING_ACTION, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'billing', '/app/settings/billing');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return flashTo(reply, '/app/settings/billing', 'billing.flash.notBilled');
    const raw = String((req.body as { ceiling?: unknown } | undefined)?.ceiling ?? '').trim();
    if (raw !== '' && !/^[0-9]{1,7}$/.test(raw)) return flashTo(reply, '/app/settings/billing', 'j3.flash.ceilingBad');
    const ceiling = raw === '' ? null : Number(raw);
    if (ceiling !== null && ceiling > 1_000_000) return flashTo(reply, '/app/settings/billing', 'j3.flash.ceilingBad');
    const ok = await withTenantTx(deps.db, bid.value, (tx) => setExtraCeiling(tx, ceiling, `owner:${personOf(s).id}`)).catch(() => null);
    if (ok === null) return flashTo(reply, '/app/settings/billing', 'billing.flash.failed');
    return flashTo(reply, '/app/settings/billing', ok ? 'j3.flash.ceilingSaved' : 'billing.flash.notBilled');
  });

  app.post('/app/settings/billing/card', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'billing', '/app/settings/billing');
    if (!s) return reply;
    const stripe = deps.stripe;
    const bid = parseBusinessId(s.businessId);
    if (!stripe || !bid.ok) return flashTo(reply, '/app/settings/billing', 'billing.flash.notConfigured');
    const plan = String((req.body as { plan?: unknown } | undefined)?.plan ?? '').slice(0, 40);
    const r = await withTenantTx(deps.db, bid.value, async (tx) => {
      const chosen = await chooseBilling(tx, plan);
      if (chosen !== 'chosen') return { chosen } as const;
      const row = (await sql<{ customer: string | null; card: Date | null; name: string }>`
        select w.stripe_customer_id as customer, w.card_saved_at as card, b.name
          from workspace_billing w join businesses b on b.id = w.business_id where w.business_id = ${bid.value}::uuid`.execute(tx)).rows[0];
      return { chosen, customer: row?.customer ?? null, card: row?.card ?? null, name: row?.name ?? '', email: await ownerLoginEmail(tx, bid.value) } as const;
    }).catch(() => null);
    if (!r) return flashTo(reply, '/app/settings/billing', 'billing.flash.failed');
    if (r.chosen !== 'chosen') return flashTo(reply, '/app/settings/billing', r.chosen === 'no_plan' ? 'billing.flash.noPlan' : 'billing.flash.notBilled');
    if (r.card) return flashTo(reply, '/app/settings/billing', 'billing.flash.plan');
    let customer = r.customer;
    if (!customer) {
      const made = await stripe.client.createCustomer({ businessId: bid.value, email: r.email, name: r.name });
      if (!made.ok) { req.log.warn({ reason: made.error }, 'stripe customer not made'); return flashTo(reply, '/app/settings/billing', 'billing.flash.failed'); }
      customer = made.value.id;
      await withTenantTx(deps.db, bid.value, (tx) => setStripeCustomer(tx, customer!));
    }
    const session = await stripe.client.setupCheckout({
      customerId: customer, businessId: bid.value, locale: localeOf(req),
      successUrl: `${billingBase}/app/settings/billing?card=saved`, cancelUrl: `${billingBase}/app/settings/billing?card=cancelled`,
    });
    if (!session.ok) { req.log.warn({ reason: session.error }, 'stripe checkout not made'); return flashTo(reply, '/app/settings/billing', 'billing.flash.failed'); }
    return reply.redirect(session.value.url);
  });

  /** Stripe's own page for the card and the invoices. */
  app.post('/app/settings/billing/portal', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'billing', '/app/settings/billing');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!deps.stripe || !bid.ok) return flashTo(reply, '/app/settings/billing', 'billing.flash.notConfigured');
    const customer = await withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ c: string | null }>`
      select stripe_customer_id as c from workspace_billing where business_id = ${bid.value}::uuid`.execute(tx)).rows[0]?.c ?? null).catch(() => null);
    if (!customer) return flashTo(reply, '/app/settings/billing', 'billing.flash.failed');
    const p = await deps.stripe.client.portal({ customerId: customer, returnUrl: `${billingBase}/app/settings/billing`, locale: localeOf(req) });
    if (!p.ok) { req.log.warn({ reason: p.error }, 'stripe portal not made'); return flashTo(reply, '/app/settings/billing', 'billing.flash.failed'); }
    return reply.redirect(p.value.url);
  });

  /**
   * Stripe's word, signed (`Stripe-Signature`, verified over the raw body; a
   * bad or old signature is 400 and changes nothing). 500 asks Stripe to send
   * it again: a step that needed Stripe failed half-way.
   */
  if (deps.stripe) {
    const stripe = deps.stripe;
    void app.register(async (scope) => {
      scope.removeContentTypeParser('application/json');
      scope.addContentTypeParser('application/json', { parseAs: 'string' }, (_r, body, done) => done(null, body));
      scope.post('/hooks/stripe', async (req, reply) => {
        const raw = typeof req.body === 'string' ? req.body : '';
        const e = verifyStripeEvent(raw, String(req.headers['stripe-signature'] ?? '') || undefined, stripe.webhookSecret, Math.floor(Date.now() / 1000));
        if (!e || 'account' in JSON.parse(raw)) return reply.code(400).send({ error: 'signature' });
        const outcome = await handleStripeEvent(deps.db, stripe.client, e).catch((err: unknown) => {
          req.log.warn({ reason: loggableMessage(err instanceof Error ? err.message : String(err)) }, 'stripe event failed');
          return 'retry' as const;
        });
        return outcome === 'retry' ? reply.code(500).send({ error: 'retry' }) : reply.code(200).send({ received: true });
      });
    });
  }

  /** Jury fix S4: the signed-in person's own name, read fresh (a sign-in without a person row has none to change). */
  const accountName = async (s: OwnerSession): Promise<{ readonly name?: string }> => {
    const id = personOf(s).id; const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return {};
    const r = await withTenantTx(deps.db, bid.value, (tx) => sql<{ name: string }>`select name from people where id = ${id}::uuid and archived_at is null`.execute(tx));
    return r.rows[0] ? { name: r.rows[0].name } : {};
  };
  app.get('/app/settings/personal/account', authed('settings', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    const mine = bid.ok ? await loginOfPerson(deps.db, bid.value, personOf(s).id).catch(() => null) : null;
    const flash = takeFlash(req, reply);
    const accountant = personOf(s).kind === 'accountant';
    return renderAccount({ email: mine?.email ?? null, passwordMin: PASSWORD_MIN, recovery: recoveryOn, accountant, ...await accountName(s) }, locale, flash);
  }));

  /**
   * Phase 2 · CC-12 + CC-02 — her data, out; and her data, gone.
   *
   * OWNER-ONLY as a PAGE, not only on submit (G9a's rule): the export is every
   * buyer, every message and every price in one file, and the deletion request
   * cannot be undone from inside the product. Staff are told whose decision it
   * is rather than shown a form that turns them away.
   */
  app.get('/app/settings/business/data', ownerPage('data_rights', 'settings', '/app/settings/setup',
    async (s, req, reply, locale) => {
      // Rule 104 — the workspace's Copilot history policy is a section of this page: whether the workspace allows
      // history, and the team (never what anyone kept). Read through the same narrow port; without it (or when it
      // does not answer) the policy reads off and nobody is listed, as its older page read.
      const mem = deps.advisorMemory, me = personOf(s).id;
      const history = {
        workspaceOn: mem ? await mem.state(s.businessId, me, new Date()).then((st) => st.workspaceOn).catch(() => false) : false,
        team: mem ? await mem.team(s.businessId, me).catch(() => []) : [],
      };
      return renderDataRights(
        { ...await loadDataRights(deps.db, s.businessId), contact: deps.legalContact ?? null, history,
          // 0126 — the installation's own workspace (the one the access code opens) is never closed from inside it.
          closable: s.businessId !== deps.businessId && personOf(s).id !== 'owner', outreach: outreachShown() },
        locale, takeFlash(req, reply), personOf(s));
    }));

  /**
   * One file, streamed as an attachment.
   *
   * THE THROTTLE IS PER BUSINESS, not per caller: six links on a page that a
   * browser may prefetch, against six queries that each read a whole table.
   * The budget is generous enough that pressing every link twice is fine and
   * tight enough that a loop is not. In memory, so it does not survive a
   * restart — it is a brake on a hammering loop, not a quota anybody is owed.
   */
  const exportThrottle = makeThrottle({ max: 30, windowMs: 10 * 60_000 });
  /** A request id as the form carries it; anything else never reaches the query. */
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  /**
   * Jury fix S4 (2026-12-04) — "Download everything": every file of the page in one archive, as each is downloaded
   * alone (the same loaders, the same dialect, each recorded on the business's own trail). One pass of the throttle.
   */
  app.get('/app/settings/data/everything.zip', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/setup');
    if (!s) return reply;
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) {
      return flashTo(reply, '/app/settings/data', 'data.export.flash.tooMany');
    }
    const locale = localeOf(req), now = new Date();
    const files: { name: string; data: Buffer }[] = [];
    for (const subject of EXPORT_SUBJECTS) {
      if (subject === 'contacts' && !outreachShown()) continue;
      const sheet = await loadExport(deps.db, s.businessId, subject, locale);
      await recordExport(deps.db, s.businessId, subject, sheet.rows.length, personOf(s).id);
      files.push({ name: csvFilename(downloadName(subject, locale), now), data: Buffer.from(csvFile(sheet.header, sheet.rows, show.csvDialectFor(locale)), 'utf8') });
    }
    return reply
      .type('application/zip')
      .header('content-disposition', `attachment; filename="nomi-${now.toISOString().slice(0, 10)}.zip"`)
      .header('cache-control', 'no-store')
      .send(zipWrite(files));
  });

  // A2.4 (0172) — the owner's copy of their books: every posted line, never cut off, with its receipt — what
  // closing waits for. Its own route: a generic subject stops at EXPORT_MAX_ROWS, and a statutory copy may not.
  app.get('/app/settings/data/books.csv', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/setup');
    if (!s) return reply;
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) {
      return flashTo(reply, '/app/settings/data', 'data.export.flash.tooMany');
    }
    const file = await makeBooksFile(deps.db, s.businessId, personOf(s).id, show.csvDialectFor(localeOf(req)));
    if (!file) return reply.callNotFound();
    return reply
      .type('text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${csvFilename('books', new Date())}"`)
      .header('cache-control', 'no-store')
      .send(file.csv);
  });

  /**
   * E1 (0205) — THE OWNER'S COPY OF THEIR PAPERS: every paper in one archive, with its index. The owner's alone, like
   * the books copy: it is what a closing workspace waits for. Made whole or not at all: a paper that cannot be opened
   * stops it, no receipt is written, and the page says so.
   */
  app.get('/app/settings/data/papers.zip', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/setup');
    if (!s) return reply;
    // An installation with no papers store cannot open a paper: said as a copy not made, nothing recorded.
    if (!deps.documents) return flashTo(reply, '/app/settings/data#papers', 'data.flash.papersFailed');
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) {
      return flashTo(reply, '/app/settings/data', 'data.export.flash.tooMany');
    }
    const made = await makePapersArchive(deps.db, s.businessId, personOf(s).id, deps.documents, show.csvDialectFor(localeOf(req)))
      .catch(() => 'failed' as const);
    if (made === 'failed') return flashTo(reply, '/app/settings/data#papers', 'data.flash.papersFailed');
    if (!made) return reply.callNotFound();
    return reply
      .type('application/zip')
      .header('content-disposition', `attachment; filename="papers-${new Date().toISOString().slice(0, 10)}.zip"`)
      .header('cache-control', 'no-store')
      .send(made.file);
  });

  // A5 — the books' home, and the copy from it: the owner's and the accountant's (the guard above decides who).
  const booksScopeOf = (req:FastifyRequest):BooksOverviewOptions => {
    const q=req.query as Record<string,unknown>;
    const ids=(key:string):string[]=>{const v=q[key];return (Array.isArray(v)?v:typeof v==='string'?[v]:[]).filter((x):x is string=>typeof x==='string');};
    return {today:booksToday(),cashAccountIds:ids('cash'),payableAccountIds:ids('payable'),transferAccountIds:ids('transfer')};
  };
  const overviewPageOf=(req:FastifyRequest):number=>{const p=Number((req.query as {page?:unknown}).page);return Number.isSafeInteger(p)&&p>0?p:1;};
  const overviewAccounts=(tx:Tx,bid:string)=>sql<ScopeAccount>`select id::text as id,code,name,kind,is_active as active from accounts where business_id=${bid}::uuid order by code,id`.execute(tx).then(r=>r.rows);
  app.get('/app/books', async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=parseBusinessId(s.businessId);if(!bid.ok)return reply.callNotFound();const locale=localeOf(req);
    if(!booksShown())return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'books.off.title'),active:'none',bodyHtml:renderBooksOff(locale,businessName()??'')}));
    const scope=booksScopeOf(req);
    const data=await withTenantTx(deps.db,bid.value,async(tx)=>({overview:await readBooksOverview(tx,bid.value,scope),accounts:await overviewAccounts(tx,bid.value),recent:await listEntries(tx,bid.value),config:await booksAccountsOf(tx,bid.value),close:await closeState(tx,bid.value),orders:booksMay(personOf(s),'post')?await ordersToEnter(tx,bid.value):[]}));
    // Jury fix I6 (BOOKS-15): the confirmed orders not in the books yet, and their total where they share one currency.
    const currencies=[...new Set(data.orders.map(x=>x.currency))];
    const ordersWaiting={n:data.orders.length,currency:currencies.length===1?currencies[0]!:null,total:currencies.length===1?data.orders.reduce((sum,x)=>addDecimal(sum,decimal(x.total)),decimal('0')):null};
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'books.home.title'),active:'settings',bodyHtml:flashBanner(takeFlash(req,reply))+renderBooksOverview(locale,personOf(s),data.overview,scope,data.accounts,data.recent,{year:!!data.close.start&&data.close.years.length>0,accounts:!!data.config.salesJournalId&&!!data.config.receivableAccountId&&!!data.config.salesAccountId},booksMay(personOf(s),'post')?await booksSetupOf(bid.value):null,ordersWaiting)}));
  });
  app.get('/app/settings/books/connections', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.callNotFound();
    // B18 — the books switched off: only an accountant reaches here (the guard above), and is told so plainly.
    if (!booksShown()) {
      return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.off.title'), active: 'none',
        bodyHtml: renderBooksOff(locale, businessName() ?? '') }));
    }
    // B3 — Google Sheets, where this installation has its client: the owner's door to connect, or the connection.
    const sheetsConn = deps.credentialKey ? await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'sheets')) : null;
    // B5 — a connected system no read has reached for two days is said, with the day it last answered.
    // 0212 / 0213 — a grant Nomi no longer uses that its system has not confirmed given back, said under its system.
    const stale = deps.credentialKey ? await withTenantTx(deps.db, bid.value, (tx) => staleGrants(tx, null, bid.value)) : [];
    const staleOf = (system: 'xero' | 'quickbooks' | 'sheets') => stale.filter((g) => g.system === system).map((g) => g.staleSince);
    const sheets = { offered: sheetsReady(), connection: sheetsConn, silent: sheetsConn ? silentSince(sheetsConn, new Date()) : null, stale: staleOf('sheets') };
    // B4 — the shop's own Odoo: offered wherever grants can be sealed; its key's life said on the page (item 14).
    const odooConn = deps.credentialKey ? await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'odoo')) : null;
    const odoo = { offered: Boolean(deps.credentialKey), connection: odooConn, silent: odooConn ? silentSince(odooConn, new Date()) : null,
      key: odooConn && odooConn.state === 'connected' ? odooKeyState(odooConn.connectedAt.slice(0, 10), odooConn.keyExpiresOn, todayIso()) : null };
    // D8 — the shop's own Xero, where this installation has its client.
    const xeroConn = deps.credentialKey ? await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'xero')) : null;
    const xero = { offered: xeroReady(), connection: xeroConn, silent: xeroConn ? silentSince(xeroConn, new Date()) : null, stale: staleOf('xero') };
    // D9 — the shop's own QuickBooks, likewise.
    const qboConn = deps.credentialKey ? await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'quickbooks')) : null;
    const quickbooks = { offered: qboReady(), connection: qboConn, silent: qboConn ? silentSince(qboConn, new Date()) : null, stale: staleOf('quickbooks') };
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.connections'),active:'settings',bodyHtml:flashBanner(takeFlash(req,reply))+renderBooksConnections(locale,personOf(s),{sheets,odoo,xero,quickbooks})}));
  });
  // The old GET addresses remain guarded aliases; commands and downloads keep their contracts.
  app.get('/app/books/entries',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/advanced/entries'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/entries/new',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/advanced/entries/new'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/entries/:id',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect(`/app/books/advanced/entries/${encodeURIComponent((req.params as {id:string}).id)}`+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/entries/:id/edit',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect(`/app/books/advanced/entries/${encodeURIComponent((req.params as {id:string}).id)}/edit`+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/trial-balance',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/advanced/trial-balance'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/closing',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/year-end'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/fec',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/reports/fec'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/papers',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/books/spending'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/papers/:id',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect(`/app/books/spending/${encodeURIComponent((req.params as {id:string}).id)}`+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/fields',async(req,reply)=>!sessionOf(req)?reply.redirect('/login'):reply.redirect('/app/settings/books/fields'+(req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''),302));
  app.get('/app/books/books.csv', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) return flashTo(reply, '/app/books', 'data.export.flash.tooMany');
    const file = await makeBooksFile(deps.db, s.businessId, personOf(s).id, show.csvDialectFor(localeOf(req)));
    if (!file) return reply.callNotFound();
    return reply.type('text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${csvFilename('books', new Date())}"`)
      .header('cache-control', 'no-store').send(file.csv);
  });

  /**
   * B2 — THE NOMI WORKBOOK. Out: the books as the workbook (a copy, like the file above — the accountant's too). In: a
   * workbook read back as ONE change or none (src/db/booksInterchange.ts), its entries as drafts for the owner to post.
   * A file that is not the workbook says so; a workbook with problems is shown with every one, by sheet, row and
   * column, and nothing is read in — the page answers 422 rather than moving on, because nothing changed.
   */
  const bookCurrencyOf = async (bid: BusinessId): Promise<string> =>
    withTenantTx(deps.db, bid, async (tx) => (await sql<{ c: string }>`select books_currency(${bid}::uuid) as c`.execute(tx)).rows[0]!.c);
  app.get('/app/books/workbook.xlsx', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.callNotFound();
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) return flashTo(reply, '/app/books', 'data.export.flash.tooMany');
    const excel = booksConnector('excel', { bookCurrency: await bookCurrencyOf(bid.value) });
    const books = await withTenantTx(deps.db, bid.value, (tx) => readBooks(tx, bid.value));
    return reply.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('content-disposition', `attachment; filename="${csvFilename('books', new Date()).replace(/\.csv$/, '.xlsx')}"`)
      .header('cache-control', 'no-store').send(excel.fromBooks(books));
  });
  app.post('/app/books/workbook', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.callNotFound();
    const locale = localeOf(req);
    let bytes: Buffer | null = null;
    let fileName = 'workbook.xlsx';
    try {
      const file = await req.file();
      bytes = file ? await file.toBuffer() : null;
      if (file?.filename) fileName = file.filename.slice(0, 200);
    } catch { bytes = null; }
    const excel = booksConnector('excel', { bookCurrency: await bookCurrencyOf(bid.value) });
    const values = { workbook: bytes ?? undefined };
    if (configProblems(excel.config, values).length > 0) return flashTo(reply, '/app/books/workbook', 'books.flash.notWorkbook');
    const opened = await excel.connect(values);
    if (opened.kind === 'refused') return flashTo(reply, '/app/books/workbook', 'books.flash.notWorkbook');
    const read = await excel.changedSince(opened.source, null);
    const refuse = (problems: Parameters<typeof renderWorkbookRefused>[1], before?: BeforeBooks) => reply.code(422).type('text/html; charset=utf-8')
      .send(page(req, { title: t(locale, 'books.workbook.refused.title'), active: 'settings',
        bodyHtml: renderWorkbookRefused(locale, problems, undefined, before ? { ...before, from: 'workbook' } : undefined) }));
    if (read.kind === 'refused') return flashTo(reply, '/app/books/workbook', 'books.flash.notWorkbook');
    if (read.problems.length > 0) return refuse(read.problems);
    // E3 (0207) — entries dated before the books' open window are history, not in the books: the workbook itself is
    // kept with the papers, marked so. Without a store for papers, they stay a problem to fix, as before.
    const out = await readInBooks(deps.db, bid.value, personOf(s).id, 'excel', read.data, read.where, deps.documents
      ? { kind: 'keep_file', store: deps.documents, name: fileName, mediaType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: bytes! }
      : { kind: 'refuse' });
    if (out.kind === 'refused') return refuse(out.problems, out.beforeBooks);
    const counts = { added: out.added, replaced: out.replaced, unchanged: out.unchanged };
    if (out.history?.documentId) return flashTo(reply, `/app/books/spending/${out.history.documentId}`, 'books.flash.workbookReadHistory', { ...counts, history: out.history.entries });
    return flashTo(reply, '/app/books', 'books.flash.workbookRead', counts);
  });

  /**
   * B3 — THE BOOKS IN THE OWNER'S GOOGLE SHEETS. Connect (OAuth with PKCE, `drive.file` only; the callback tied to
   * the person who started it by a signed ten-minute cookie, as the mailbox's is), and on connecting a NEW
   * spreadsheet with the books in it — the only kind of file `drive.file` lets Nomi touch. Read in: the same
   * read-in as the workbook's (one change or none, entries as drafts). A grant Google no longer honours is
   * "connect again", and nothing is read: never empty books. All of it the owner's (the `post` action).
   */
  const SHEETS_COOKIE = 'yf_sheets_oauth';
  const sheetsRedirect = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/books/sheets/callback`;
  function sheetsReady(): boolean { return Boolean(deps.sheetsClient && deps.publicBaseUrl && deps.credentialKey); }
  const sheetsDeps = () => ({ client: deps.sheetsClient!, fetch: deps.oauthFetch ?? (fetch as unknown as OAuthFetch) });
  app.get('/app/books/sheets/start', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    if (!sheetsReady()) return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotOffered');
    const { verifier, challenge } = pkcePair();
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, SHEETS_COOKIE, mintOAuthState(deps.sessionSecret, { provider: 'google', verifier, nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/books/sheets', maxAgeSec: 600 });
    return reply.redirect(sheetsAuthorizeUrl(deps.sheetsClient!, { redirectUri: sheetsRedirect(), state: nonce, challenge }));
  });
  app.get('/app/books/sheets/callback', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[SHEETS_COOKIE];
    writeCookie(reply, SHEETS_COOKIE, '', { path: '/app/books/sheets', maxAgeSec: 0 });   // used once, whatever happens
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    const bid = parseBusinessId(s.businessId);
    if (!sheetsReady() || !bid.ok || !state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)
        || q.error || typeof q.code !== 'string' || !q.code) {
      return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotConnected');
    }
    const d = sheetsDeps();
    const connected = await booksConnector('sheets', { bookCurrency: await bookCurrencyOf(bid.value), sheets: d })!.connect({ code: q.code.slice(0, 2048), verifier: state.verifier, redirectUri: sheetsRedirect() });
    if (connected.kind === 'refused') return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotConnected');
    const books = await withTenantTx(deps.db, bid.value, async (tx) => ({
      data: await readBooks(tx, bid.value),
      name: (await sql<{ name: string | null }>`select name from businesses where id = ${bid.value}::uuid`.execute(tx)).rows[0]?.name ?? 'Nomi',
    }));
    const made = await createSpreadsheet(d, connected.source.accessToken, `${books.name} · Nomi`, books.data);
    if (made.kind === 'refused') return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotConnected');
    const saved = await withTenantTx(deps.db, bid.value, async (tx) => {
      const out = await saveConnection(tx, deps.credentialKey!, {
        businessId: bid.value, system: 'sheets', secret: connected.grant!.secret, by: personOf(s).id,
        settings: { spreadsheetId: made.spreadsheetId, url: made.url },
      });
      // C4 — what Nomi wrote there is remembered: the owner's later edits are then told from Nomi's own.
      await rememberWritten(tx, bid.value, 'sheets', books.data);
      return out;
    });
    // 0213 — an old grant this replaced that Google had not confirmed given back: said, and tried again every hour
    if (saved.stale) return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsConnectedStale');
    return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsConnected');
  });
  /** B5 — one read for the button and the morning's job alike (src/books/readIn.ts). */
  const readDeps = () => ({ db: deps.db, credentialKey: deps.credentialKey!, ...(sheetsReady() ? { sheets: sheetsDeps() } : {}),
    odoo: { post: deps.odooPost ?? publicPost, today: todayIso }, ...(xeroReady() ? { xero: xeroDeps() } : {}), ...(qboReady() ? { quickbooks: qboDeps() } : {}) });
  const SYSTEM_NAME = { sheets: 'Google Sheets', odoo: 'Odoo', xero: 'Xero', quickbooks: 'QuickBooks' } as const;
  const answerRead = (req: FastifyRequest, reply: FastifyReply, system: 'sheets' | 'odoo' | 'xero' | 'quickbooks', r: Awaited<ReturnType<typeof readConnectedSystem>>) => {
    const locale = localeOf(req);
    if (r.kind === 'read') {
      const counts = { added: r.added, replaced: r.replaced, unchanged: r.unchanged };
      return r.leftThere > 0
        ? flashTo(reply, '/app/books', 'books.flash.readLeftThere', { ...counts, history: r.leftThere, system: SYSTEM_NAME[system] })
        : flashTo(reply, '/app/books', 'books.flash.workbookRead', counts);
    }
    if (r.kind === 'problems') {
      return reply.code(422).type('text/html; charset=utf-8')
        .send(page(req, { title: t(locale, 'books.workbook.refused.title'), active: 'settings',
          ...((system === 'odoo' || system === 'xero') && r.undatedTaxes?.length?{booksPath:'/app/settings/books/country'}:{}),
          bodyHtml: renderWorkbookRefused(locale, r.problems, (system === 'odoo' || system === 'xero') && r.undatedTaxes ? { system, taxes: r.undatedTaxes } : undefined,
            system === 'sheets' && r.beforeBooks ? { ...r.beforeBooks, from: 'sheets' } : undefined) }));
    }
    if (system === 'xero') return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotRead', { why: xeroWhy(locale, r.reason) });
    if (system === 'quickbooks') return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotRead', { why: ledgerWhy(locale, 'quickbooks', r.reason) });
    if (system === 'sheets') return flashTo(reply, '/app/settings/books/connections#sheets', r.reason === 'unreachable' ? 'books.flash.notReachable' : 'books.flash.connectAgain');
    return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.odooNotRead', { why: t(locale, `books.connection.${r.reason}` as MessageKey, { system: 'Odoo' }) });
  };
  /**
   * C4 — WRITING BACK: the books to the spreadsheet, Nomi's posted entries to Odoo. A conflict is shown and waits —
   * the page lists it and nothing is written over anything (src/books/writeBack.ts).
   */
  const answerWrite = (req: FastifyRequest, reply: FastifyReply, system: 'sheets' | 'odoo' | 'xero' | 'quickbooks', r: WriteResult) => {
    const locale = localeOf(req);
    const back = `/app/settings/books/connections#${system}`;
    if (r.kind === 'written') return flashTo(reply, back, 'books.flash.written', { n: r.count });
    if (r.kind === 'refused') {
      return flashTo(reply, back, 'books.flash.notWritten', { why: system === 'xero' || system === 'quickbooks' ? ledgerWhy(locale, system, r.reason)
        : t(locale, `books.connection.${r.reason}` as MessageKey, { system: system === 'odoo' ? 'Odoo' : t(locale, 'books.sheets.title') }) });
    }
    return reply.code(409).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.conflict.title'), active: 'settings',
      bodyHtml: renderWriteConflicts(locale, system, r) }));
  };
  app.post('/app/books/sheets/write', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!sheetsReady()) return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotOffered');
    return answerWrite(req, reply, 'sheets', await writeBackSheets(readDeps(), s.businessId));
  });
  app.post('/app/books/odoo/write', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.sheetsNotOffered');
    return answerWrite(req, reply, 'odoo', await writeBackOdoo(readDeps(), s.businessId));
  });
  app.post('/app/books/sheets/read', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    if (!sheetsReady()) return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotOffered');
    return answerRead(req, reply, 'sheets', await readConnectedSystem(readDeps(), s.businessId, 'sheets', personOf(s).id));
  });
  /**
   * B4 — THE SHOP'S OWN ODOO. Connect is item 15: the address (a public https one, never a private), the name, the key
   * and the date it ends, tried against Odoo before anything is saved, each wrong one said. Read in: Odoo's entries
   * since the last read (its write date), the rest whole, through the same read-in. Item 14: from 80 days of a key's
   * life the page asks for a new one; on its end, reading stops with that reason and Odoo is not called again. The
   * key is the owner's to delete in Odoo; disconnecting makes Nomi forget it.
   */
  const todayIso = () => new Date().toISOString().slice(0, 10);
  // Books dates are calendar days in this request's workspace, matching books_today in the command services.
  const booksToday = () => dayKey(new Date(), workspaceZone());
  const odooCtx = async (bid: BusinessId) => ({ bookCurrency: await bookCurrencyOf(bid), odoo: { post: deps.odooPost ?? publicPost, today: todayIso } });
  app.post('/app/books/odoo/connect', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const locale = localeOf(req);
    if (!bid.ok || !deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.sheetsNotOffered');
    const f = (req.body ?? {}) as Record<string, unknown>;
    const field = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).slice(0, 500) : '');
    const odooC = booksConnector('odoo', await odooCtx(bid.value))!;
    const values = { url: field('url'), database: field('database'), key: field('key'), expires: field('expires') };
    const connected = configProblems(odooC.config, values).length > 0 ? { kind: 'refused' as const, reason: 'wrong_credentials' as const } : await odooC.connect(values);
    if (connected.kind === 'refused') {
      return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.odooRefused', { why: t(locale, `books.connection.${connected.reason}` as MessageKey, { system: 'Odoo' }) });
    }
    await withTenantTx(deps.db, bid.value, (tx) => saveConnection(tx, deps.credentialKey!, {
      businessId: bid.value, system: 'odoo', secret: connected.grant!.secret, by: personOf(s).id,
      settings: { url: connected.source.origin, database: connected.source.database }, keyExpiresOn: connected.grant!.expiresAt,
    }));
    return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.odooConnected');
  });
  app.post('/app/books/odoo/read', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    if (!deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.sheetsNotOffered');
    return answerRead(req, reply, 'odoo', await readConnectedSystem(readDeps(), s.businessId, 'odoo', personOf(s).id));
  });
  /**
   * C0 (0181) — the owner confirms the day a tax took effect, for a tax its system gave none (Odoo). A tax Nomi already
   * holds from that system moves to that day — unless a posted entry already relies on its present day, which the
   * database refuses (a used version never changes), and the owner is told so.
   */
  app.post('/app/books/taxes/start', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const code = typeof f['code'] === 'string' ? f['code'] : '';
    const from = typeof f['from'] === 'string' ? f['from'] : '';
    const today = todayIso();
    const system = f['system'] === 'xero' ? 'xero' : f['system'] === 'odoo' ? 'odoo' : null;
    if (!bid.ok || !system || !/^[A-Z0-9_-]{1,12}$/.test(code) || !/^\d{4}-\d{2}-\d{2}$/.test(from) || from > today
        || Number.isNaN(Date.parse(`${from}T00:00:00Z`))) {
      return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.taxStartBad');
    }
    try {
      await withTenantTx(deps.db, bid.value, async (tx) => {
        await sql`insert into tax_start_dates (business_id, system, code, valid_from, confirmed_by) values (${bid.value}::uuid, ${system}, ${code}, ${from}::date, ${personOf(s).id})
          on conflict (business_id, system, code) do update set valid_from = excluded.valid_from, confirmed_by = excluded.confirmed_by, confirmed_at = now()`.execute(tx);
        await sql`update tax_codes set valid_from = ${from}::date where business_id = ${bid.value}::uuid and code = ${code}
          and valid_from = (select min(valid_from) from tax_codes where business_id = ${bid.value}::uuid and code = ${code})`.execute(tx);
      });
    } catch {
      return flashTo(reply, `/app/settings/books/connections#${system}`, 'books.flash.taxStartUsed');
    }
    return flashTo(reply, `/app/settings/books/connections#${system}`, 'books.flash.taxStartSaved', { system: system === 'xero' ? 'Xero' : 'Odoo' });
  });
  /**
   * C1 (item 3) — ENTRIES BY HAND. The list and each entry are the books' to see (the accountant too); drafting,
   * posting, discarding and reversing are the owner's. Every rule is the database's: these routes ask, and say its
   * refusal in the owner's words.
   */
  const entryRefusedWhy = (locale: Locale, r: EntryRefusal) =>
    t(locale, `books.entry.refused.${r.reason}` as MessageKey, { detail: r.detail ?? '' });
  const bidOf = (s: OwnerSession) => { const b = parseBusinessId(s.businessId); return b.ok ? b.value : null; };
  const entryPaper=async(req:FastifyRequest,bid:BusinessId,entryId:string|null)=>{
    const raw=((req.body??{}) as Record<string,unknown>)['paper'];if(raw===undefined)return null;
    if(typeof raw!=='string'||!entryId||!/^[0-9a-f-]{36}$/i.test(raw))return false;
    return withTenantTx(deps.db,bid,async(tx)=>{const p=await paperOf(tx,bid,raw);return p&&(p.entryId===entryId||p.readings.some(r=>r.entryId===entryId))?p:false;});
  };
  const entryFrom=(req:FastifyRequest)=>{const input=(req.method==='GET'?req.query:req.body) as Record<string,unknown>|undefined;return safeBooksReturn(input?.['from']);};
  const entryContext=(req:FastifyRequest)=>{const from=entryFrom(req);return from?{returnHref:from}:{};};
  const entryDestination=(req:FastifyRequest,path:string)=>{const from=entryFrom(req);return from?path+(path.includes('?')?'&':'?')+'from='+encodeURIComponent(from):path;};
  const paperDraftHref=(req:FastifyRequest,paperId:string,entryId:string)=>entryDestination(req,`/app/books/spending/${paperId}/draft?entry=${entryId}`);
  app.get('/app/books/advanced/entries', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const rows = await withTenantTx(deps.db, bid, (tx) => listEntries(tx, bid));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.entries.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderEntries(locale, personOf(s), rows)}` }));
  });
  app.get('/app/books/advanced/entries/new', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const c = await withTenantTx(deps.db, bid, (tx) => entryChoices(tx, bid));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.entries.new'), active: 'settings',
      bodyHtml: renderNewEntry(locale, c, {}, [], booksToday(),null,entryContext(req)) }));
  });
  /** A new entry's draft, or (0216 (a)) a draft saved over: one form, one set of checks. */
  const saveEntry = async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const editing = (req.params as { id?: string }).id ?? null;
    if (editing !== null && !/^[0-9a-f-]{36}$/i.test(editing)) return reply.callNotFound();
    const paper=await entryPaper(req,bid,editing);if(paper===false)return reply.callNotFound();
    const locale = localeOf(req);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries(f)) if (typeof v === 'string') values[k] = v.slice(0, k.startsWith('cf_') ? 600 : 300);
    const c = await withTenantTx(deps.db, bid, (tx) => entryChoices(tx, bid));
    const problems: string[] = [];
    // D7 — the custom values, checked as the database checks them, each named by its field.
    const said = (w: { label: string; why: 'bad_field_value' | 'required_field' }) =>
      t(locale, w.why === 'required_field' ? 'books.fields.problem.required' : 'books.fields.problem.value', { label: w.label });
    const entryCustom = customFromForm(c.fields, 'entry', values, ENTRY_CUSTOM);
    problems.push(...entryCustom.wrong.map(said));
    const has = (rows: readonly { id: string }[], id: string | undefined) => !!id && rows.some((r) => r.id === id);
    if (!has(c.journals, values['journal'])) problems.push(t(locale, 'books.entry.problem.journal'));
    const date = values['date'] ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) problems.push(t(locale, 'books.entry.problem.date'));
    const label = (values['label'] ?? '').trim();
    if (!label) problems.push(t(locale, 'books.entry.problem.label'));
    const docDate = (values['documentDate'] ?? '').trim();
    if (docDate && !/^\d{4}-\d{2}-\d{2}$/.test(docDate)) problems.push(t(locale, 'books.entry.problem.date'));
    const lines: DraftLine[] = [];
    const figure = (raw: string | undefined, n: number): Decimal | null | 'bad' => {
      const x = (raw ?? '').trim();
      if (!x) return null;
      const r = readTypedAmount(x);
      if (r === 'ambiguous') { problems.push(t(locale, 'books.entry.problem.ambiguous', { n })); return 'bad'; }
      if (r === null || r === '0') { problems.push(t(locale, 'books.entry.problem.amount', { n })); return 'bad'; }
      return r;
    };
    for (let i = 0; i < formLines(values, ENTRY_FORM_LINES, 'account'); i++) {
      const n = i + 1;
      const account = values[`account${i}`];
      const debit = figure(values[`debit${i}`], n); const credit = figure(values[`credit${i}`], n);
      if (!account && debit === null && credit === null) continue;
      if (!has(c.accounts, account)) { problems.push(t(locale, 'books.entry.problem.account', { n })); continue; }
      if (debit === 'bad' || credit === 'bad') continue;
      if ((debit === null) === (credit === null)) { problems.push(t(locale, 'books.entry.problem.oneSide', { n })); continue; }
      const currency = values[`currency${i}`] ?? c.bookCurrency;
      if (!(CURRENCIES as readonly string[]).includes(currency)) { problems.push(t(locale, 'books.entry.problem.amount', { n })); continue; }
      const party = values[`party${i}`] || null; const tax = values[`tax${i}`] || null;
      if ((party && !has(c.parties, party)) || (tax && !has(c.taxCodes, tax))) { problems.push(t(locale, 'books.entry.problem.account', { n })); continue; }
      const custom = customFromForm(c.fields, 'line', values, lineCustom(i));
      if (custom.wrong.length > 0) { problems.push(...custom.wrong.map((w) => said({ ...w, label: `${w.label} ${n}` }))); continue; }
      lines.push({ accountId: account!, partyId: party, taxCodeId: tax, currency, debit, credit,
        label: (values[`label${i}`] ?? '').trim() || null, isFx: values[`fx${i}`] === '1', custom: custom.values });
    }
    if (problems.length === 0 && lines.length < 2) problems.push(t(locale, 'books.entry.problem.twoLines'));
    const again = async(list: readonly string[]) => {
      const entry=paper&&editing?await withTenantTx(deps.db,bid,tx=>loadEntry(tx,bid,editing)):null;
      return reply.code(422).type('text/html; charset=utf-8').send(page(req,{title:t(locale,editing?'books.draft.editTitle':'books.entries.new'),active:'settings',...(paper?{booksPath:'/app/books/spending'}:{}),bodyHtml:paper&&entry?renderSpendingDraft(locale,personOf(s),paper,entry,c,values,list,booksToday(),{...entryContext(req),previewHref:`/app/books/spending/${paper.id}/preview`}):renderNewEntry(locale,c,values,list,booksToday(),editing,entryContext(req))}));
    };
    if (problems.length > 0) return again(problems);
    const input = { journalId: values['journal']!, date, label, documentRef: (values['documentRef'] ?? '').trim() || null, documentDate: docDate || null, lines,
      custom: entryCustom.values };
    const out = await withTenantTx(deps.db, bid, (tx) => (editing ? redraftEntry(tx, bid, editing, input) : draftEntry(tx, bid, personOf(s).id, input)));
    if (out.kind === 'refused') return again([entryRefusedWhy(locale, out)]);
    if(paper)return flashTo(reply,paperDraftHref(req,paper.id,editing!),'books.flash.draftSaved');
    return editing ? flashTo(reply, entryDestination(req,`/app/books/advanced/entries/${out.id}`), 'books.flash.draftSaved') : reply.redirect(entryDestination(req,`/app/books/advanced/entries/${out.id}`), 303);
  };
  app.post('/app/books/entries', saveEntry);
  app.post('/app/books/entries/:id/edit', saveEntry);
  app.get('/app/books/advanced/entries/:id/edit', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ c: await entryChoices(tx, bid), v: await draftEntryForm(tx, bid, id) }));
    if (!got.v) return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.draft.editTitle'), active: 'settings',
      bodyHtml: renderNewEntry(locale, got.c, got.v, [], booksToday(), id, entryContext(req)) }));
  });
  app.get('/app/books/advanced/entries/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const found = await withTenantTx(deps.db, bid, async (tx) => { const c = await entryChoices(tx, bid); return { e: await loadEntry(tx, bid, id), c: c.bookCurrency, fields: c.fields }; });
    if (!found.e) return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: found.e.state === 'posted' ? found.e.key : t(locale, 'books.entry.state.draft'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderEntry(locale, personOf(s), found.e, booksToday(), found.c, found.fields, entryContext(req))}` }));
  });
  app.post('/app/books/entries/:id/post', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const paper=await entryPaper(req,bid,id);if(paper===false)return reply.callNotFound();
    const out = await withTenantTx(deps.db, bid, (tx) => postEntry(tx, bid, id, personOf(s).id));
    if (out.kind === 'refused') return flashTo(reply, paper?paperDraftHref(req,paper.id,id):entryDestination(req,`/app/books/advanced/entries/${id}`), 'books.flash.entryRefused', { why: entryRefusedWhy(localeOf(req), out) });
    return flashTo(reply, paper?paperDraftHref(req,paper.id,id):entryDestination(req,`/app/books/advanced/entries/${id}`), 'books.flash.entryPosted', { key: out.key });
  });
  app.post('/app/books/entries/:id/discard', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const paper=await entryPaper(req,bid,id);if(paper===false)return reply.callNotFound();
    const done = await withTenantTx(deps.db, bid, (tx) => discardEntry(tx, bid, id));
    return flashTo(reply, paper?paperDraftHref(req,paper.id,id):done ? entryFrom(req)??'/app/books/advanced/entries' : entryDestination(req,`/app/books/advanced/entries/${id}`), done ? 'books.flash.entryDiscarded' : 'books.flash.entryRefused',
      done ? undefined : { why: t(localeOf(req), 'books.entry.refused.not_a_draft', { detail: '' }) });
  });
  app.post('/app/books/entries/:id/reverse', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const date = String(((req.body ?? {}) as Record<string, unknown>)['date'] ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return flashTo(reply, entryDestination(req,`/app/books/advanced/entries/${id}`), 'books.flash.entryRefused', { why: t(localeOf(req), 'books.entry.problem.date') });
    const out = await withTenantTx(deps.db, bid, (tx) => reverseEntry(tx, bid, id, personOf(s).id, date));
    if (out.kind === 'refused') return flashTo(reply, entryDestination(req,`/app/books/advanced/entries/${id}`), 'books.flash.entryRefused', { why: entryRefusedWhy(localeOf(req), out) });
    return flashTo(reply, entryDestination(req,`/app/books/advanced/entries/${out.id}`), 'books.flash.entryReversed', { key: out.key });
  });
  /** C1 (0183) — Nomi's confirmed orders into the books, once each; and the accounts they go to. The owner's. */
  app.get('/app/books/orders', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ orders: await ordersToEnter(tx, bid), a: await booksAccountsOf(tx, bid), c: await entryChoices(tx, bid) }));
    const set = Boolean(got.a.salesJournalId && got.a.receivableAccountId && got.a.salesAccountId);
    // Jury fix E9: a Books work page, lit under Books (it was drawn as a setting).
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.orders.title'), active: 'books',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderBooksOrders(locale, got.orders, set, got.c)}` }));
  });
  app.post('/app/books/orders/:id/draft', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const f = (req.body ?? {}) as Record<string, unknown>;
    const uuid = (k: string) => (typeof f[k] === 'string' && /^[0-9a-f-]{36}$/i.test(f[k] as string) ? (f[k] as string) : null);
    const party = uuid('party');
    const out = party === null ? { kind: 'refused' as const, reason: 'no_customer' as const, detail: null }
      : await withTenantTx(deps.db, bid, (tx) => draftInvoiceFromOrder(tx, bid, id, party, uuid('taxCode'), personOf(s).id));
    if (out.kind === 'drafted') return flashTo(reply, `/app/books/invoices/${out.id}`, 'books.flash.orderDrafted');
    const why = out.reason === 'accounts_not_set' ? t(localeOf(req), 'books.orders.setFirst')
      : out.reason === 'not_an_order' ? t(localeOf(req), 'books.orders.alreadyIn')
      : out.reason === 'no_customer' ? t(localeOf(req), 'books.invoice.problem.customer')
      : out.reason === 'tax_not_found' ? t(localeOf(req), 'books.orders.taxNotFound') : entryRefusedWhy(localeOf(req), out as EntryRefusal);
    return flashTo(reply, '/app/books/orders', 'books.flash.entryRefused', { why });
  });
  // Block 2 PR 5 — the five reports in the owner's words (`src/db/booksOwnerReports.ts`), a page and a spreadsheet each.
  const ownerReportOf=async(tx:Tx,bid:BusinessId,kind:OwnerReportKind,pick:PeriodPick):Promise<OwnerReport>=>{
    const today=booksToday();const period=await periodFor(tx,bid,today,pick);
    switch(kind){
      // Jury fix I10 (rule 144) — the period before, for the comparison beside each figure
      case 'made':return {kind,data:await madeReport(tx,bid,period),before:await madeReport(tx,bid,periodBefore(period,pick))};
      case 'money':return {kind,data:await moneyReport(tx,bid,period),before:await moneyReport(tx,bid,periodBefore(period,pick))};
      case 'tax':return {kind,data:await taxReport(tx,bid,period)};
      case 'customers':return {kind,data:await customersReport(tx,bid,period),before:await customersReport(tx,bid,periodBefore(period,pick))};
      case 'unpaid':return {kind,data:await unpaidReport(tx,bid,today)};
    }
  };
  for(const kind of OWNER_REPORT_KINDS){
    app.get('/app/books/reports/'+kind,async(req,reply)=>{
      const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);
      const pick=pickOf(req.query as Record<string,unknown>);
      const got=await withTenantTx(deps.db,bid,async(tx)=>({report:await ownerReportOf(tx,bid,kind,pick),currency:await bookCurrencyOf(bid)}));
      return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,`ownerReport.${kind}` as MessageKey),active:'settings',bodyHtml:renderOwnerReport(locale,got.report,pick,got.currency)}));
    });
    app.get('/app/books/reports/'+kind+'.xlsx',async(req,reply)=>{
      const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);
      if(!exportThrottle.allow(`export:${s.businessId}`,Date.now()))return flashTo(reply,'/app/books/reports','data.export.flash.tooMany');
      const pick=pickOf(req.query as Record<string,unknown>);
      const got=await withTenantTx(deps.db,bid,async(tx)=>({report:await ownerReportOf(tx,bid,kind,pick),currency:await bookCurrencyOf(bid)}));
      const sheet=ownerReportSheet(locale,got.report,got.currency);
      return reply.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').header('content-disposition',`attachment; filename="${kind}-${pickName(pick)}-${booksToday()}.xlsx"`).header('cache-control','no-store').send(xlsxWrite([sheet]));
    });
  }
  for(const kind of ['cash','profit','suppliers','suppliers/entries'] as const)app.get('/app/books/reports/'+kind,async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);const scope=booksScopeOf(req),p={page:overviewPageOf(req)};const query=req.query as Record<string,unknown>;
    const state=['review','external','transfer'].find(v=>v===query['state']) as 'review'|'external'|'transfer'|undefined;
    const uuid=(key:string)=>typeof query[key]==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(query[key])?query[key]:undefined;
    const party=uuid('party'),account=uuid('account');const filters={...(party?{partyId:party}:{}),...(account?{accountId:account}:{}),unassigned:query['unassigned']==='1'};
    const body=await withTenantTx(deps.db,bid,async(tx)=>{
      const overview=await readBooksOverview(tx,bid,scope);
      if(kind==='profit')return renderBooksProfitReport(locale,overview,await readOverviewProfitEntries(tx,bid,scope.today,p));
      if(kind==='suppliers/entries')return renderBooksSupplierEntries(locale,overview,scope,await readOverviewSupplierEntries(tx,bid,scope,{...p,...filters}),filters);
      const accounts=await overviewAccounts(tx,bid);
      if(kind==='cash')return renderBooksCashReport(locale,overview,scope,accounts,await readOverviewCashEntries(tx,bid,scope,{...p,...(state?{state}:{})}),state?{state}:{});
      return renderBooksSupplierReport(locale,overview,scope,accounts,await readOverviewSuppliers(tx,bid,scope,p));
    });
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.support'),active:'settings',bodyHtml:body}));
  });
  /** The books' checklist as the Overview draws it: each step's state read from what is saved. */
  const booksSetupOf=(bid:BusinessId):Promise<BooksSetupState>=>withTenantTx(deps.db,bid,async(tx)=>{const v=await countryBooksOf(tx,bid),c=await closeState(tx,bid),a=await booksAccountsOf(tx,bid),m=await moneyAccountChoices(tx,bid);
      return {country:v.country,start:c.start?.day??null,years:c.years.length,opening:await startingBalancesDone(tx,bid),accounts:!!a.salesJournalId&&!!a.receivableAccountId&&!!a.salesAccountId,
        identifier:!!v.ein||!!v.companyNumber||v.moroccanIds,money:m.filter(x=>x.marked||x.byRule).length};});
  // The settings overhaul (rule 104): the checklist is a card on Books › Overview until its five steps are done, and
  // the menu lists every books setting. This address, which drew both, opens the Overview.
  app.get('/app/settings/books',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');if(!bidOf(s))return reply.callNotFound();
    return reply.redirect('/app/books',302);
  });
  /**
   * ACCOUNTS (rule 104): the posting accounts are chosen by search (the chart written once on the page), the accounts
   * that hold money are a short list whose rows act at once, the chart has its own page. A refusal draws the same
   * page again with everything typed kept and the reason under its field.
   */
  const accountsPage=async(req:FastifyRequest,reply:FastifyReply,bid:BusinessId,status:number,draft:AccountsDraft|null)=>{
    const locale=localeOf(req);
    const c=await withTenantTx(deps.db,bid,async(tx)=>({choices:await entryChoices(tx,bid),accounts:await booksAccountsOf(tx,bid),money:await moneyAccountChoices(tx,bid)}));const where=await kindAndCountryOf(bid);
    return reply.code(status).type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.accounts'),active:'settings',booksPath:'/app/settings/books/accounts',
      bodyHtml:flashBanner(takeFlash(req,reply))+renderBooksAccountsPage(locale,{accounts:c.choices.accounts,journals:c.choices.journals,chosen:c.accounts,money:c.money,cgnc:keepsMoroccanBooks(where),draft})}));
  };
  app.get('/app/settings/books/accounts',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();
    return accountsPage(req,reply,bid,200,null);
  });
  app.get('/app/settings/books/accounts/chart',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);
    const c=await withTenantTx(deps.db,bid,(tx)=>entryChoices(tx,bid));
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'books.country.chart'),active:'settings',booksPath:'/app/settings/books/accounts',bodyHtml:renderBooksChartPage(locale,c.accounts)}));
  });
  // The settings overhaul (rule 104): tax is a section of Country and tax; this address opens it there.
  app.get('/app/settings/books/tax',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');if(!bidOf(s))return reply.callNotFound();
    return reply.redirect('/app/settings/books/country#tax',302);
  });
  app.get('/app/books/reports',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);const where=await kindAndCountryOf(bid);
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.reports'),active:'settings',bodyHtml:renderBooksReportsHome(locale,false,keepsMoroccanBooks(where))}));
  });
  // The settings overhaul (rule 104): "Advanced" was a page of two links. Entries and Trial balance are items of the
  // books' sidebar now ("For your accountant"), and this address opens the first of them.
  app.get('/app/books/advanced',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');if(!bidOf(s))return reply.callNotFound();
    return reply.redirect('/app/books/advanced/entries',302);
  });
  app.post('/app/books/settings/accounts', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
    const c = await withTenantTx(deps.db, bid, (tx) => entryChoices(tx, bid));
    const journal = c.journals.some((r) => r.id === str('salesJournal')) ? str('salesJournal') : null;
    // A search field sends the account's number and name (an older form, its id): `picked` reads both. Words that
    // match no account are refused under their field, and nothing is saved.
    const options = c.accounts.map(accountOption);
    const chosen = Object.fromEntries(POSTING_FIELDS.map(([name]) => [name, picked(options, str(name))] as const));
    const errors = Object.fromEntries(POSTING_FIELDS.filter(([name]) => chosen[name] === undefined).map(([name]) => [name, t(localeOf(req), 'setBooks.acc.unknown')] as const));
    if (Object.keys(errors).length > 0) {
      return accountsPage(req, reply, bid, 422, { values: { salesJournal: journal ?? '', ...Object.fromEntries(POSTING_FIELDS.map(([name]) => [name, str(name).trim()] as const)) }, errors });
    }
    const id = (name: string): string | null => chosen[name]?.value ?? null;
    await withTenantTx(deps.db, bid, (tx) => saveBooksAccounts(tx, bid, {
      salesJournalId: journal, receivableAccountId: id('receivable'), salesAccountId: id('sales'),
      fxLossAccountId: id('fxLoss'), fxGainAccountId: id('fxGain') }));
    return flashTo(reply, '/app/settings/books/accounts', 'books.flash.accountsSaved');
  });
  /**
   * 0226 — INVOICES TO CUSTOMERS: the workspace's one switch (`books_settings.invoice_sending`). The owner's alone
   * (`booksMay 'post'`): sending a document to a customer is going live with it, so staff and the accountant read the
   * page and change nothing.
   */
  /**
   * Jury fix I5 (IA-2, IA-M1; rule 144) — the owner turns Books on or off (`businesses.books_area`, 0176). Off deletes
   * nothing. Only the owner: anyone else is not shown the page (with the books off, an accountant is sent to the books'
   * own "off" page by the guard above; staff never see Books).
   */
  app.get(BOOKS_SWITCH_PATH, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!personOf(s).isOwner) return reply.callNotFound();
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'booksOn.nav'), active: 'settings',
      bodyHtml: flashBanner(takeFlash(req, reply)) + renderBooksSwitchPage(locale, booksShown()) }));
  });
  app.post(BOOKS_SWITCH_PATH, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!personOf(s).isOwner) return flashTo(reply, '/app', 'booksOn.flash.ownerOnly');
    const state = ((req.body ?? {}) as Record<string, unknown>)['state'];
    if (state !== 'on' && state !== 'off') return flashTo(reply, BOOKS_SWITCH_PATH, 'booksOn.flash.ownerOnly');
    await withTenantTx(deps.db, bid, (tx) => sql`update businesses set books_area = ${state === 'on'} where id = ${bid}::uuid`.execute(tx));
    // The rail, the menus and every Books page read the facts: forget them, so the next page says the new state.
    facts.evict(s.businessId);
    return flashTo(reply, state === 'on' ? '/app/books' : BOOKS_SWITCH_PATH, state === 'on' ? 'booksOn.flash.on' : 'booksOn.flash.off');
  });
  app.get('/app/settings/books/invoices-out', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const v = await withTenantTx(deps.db, bid, (tx) => invoiceSettingsOf(tx, bid));
    const body = renderInvoicesOutPage(locale, v, booksMay(personOf(s), 'post'));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'side.booksInvoices'), active: 'settings', bodyHtml: flashBanner(takeFlash(req, reply)) + body }));
  });
  app.post('/app/settings/books/invoices-out', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!booksMay(personOf(s), 'post')) return flashTo(reply, '/app/settings/books/invoices-out', 'invoice.flash.ownerOnly');
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
    const on = str('on') === '1';
    // Jury fixes I2–I3 (0267): the terms (0 to 365 days), the payment details (600 characters), the paper, who an order's
    // invoice is for. A form from before these fields (or another client) keeps what is stored.
    const was = await withTenantTx(deps.db, bid, (tx) => invoiceSettingsOf(tx, bid));
    const days = 'termsDays' in f ? Number(str('termsDays')) : was.termsDays;
    const payment = 'paymentDetails' in f ? str('paymentDetails').replace(/\r\n/g, '\n') : was.paymentDetails ?? '';
    if (!Number.isInteger(days) || days < 0 || days > 365 || payment.length > 600) {
      const locale = localeOf(req);
      return reply.code(422).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'side.booksInvoices'), active: 'settings',
        bodyHtml: renderInvoicesOutPage(locale, { ...was, on }, true, t(locale, 'booksSend.settings.problem')) }));
    }
    const paper = 'paper' in f ? (str('paper') === 'a4' || str('paper') === 'letter' ? str('paper') as 'a4' | 'letter' : null) : was.paper;
    const orderTo = 'orderTo' in f ? (str('orderTo') === 'stand_in' ? 'stand_in' as const : 'customer' as const) : was.orderTo;
    await withTenantTx(deps.db, bid, (tx) => saveInvoiceSettings(tx, bid, { on, termsDays: days, paymentDetails: payment || null, paper, orderTo }));
    return flashTo(reply, '/app/settings/books/invoices-out', on === was.on ? 'booksSend.flash.settingsSaved' : on ? 'invoice.flash.switchedOn' : 'invoice.flash.switchedOff');
  });
  /**
   * C2 (item 5) — INVOICES AND PAYMENTS. The list and each invoice are the books' to see; drafting, issuing,
   * discarding, recording a payment and adding a customer are the owner's. The numbers and every rule are the
   * database's (0184); these routes ask, and say a refusal in the owner's words.
   */
  const invoiceChoices = (bid: BusinessId) => withTenantTx(deps.db, bid, async (tx) => {
    const c = await entryChoices(tx, bid);
    const a = await booksAccountsOf(tx, bid);
    // Jury fix I1 — a sale carries a sales code (never one for purchases), in the version in force today: a rate that
    // changed is offered once, at its new rate (0170's versions; the database still checks the invoice's own day).
    const today = booksToday();
    const taxCodes = (await sql<{ id: string; code: string; label: string }>`select id::text as id, code, label from tax_codes
      where business_id = ${bid}::uuid and kind in ('collected', 'exempt') and valid_from <= ${today}::date and (valid_to is null or valid_to > ${today}::date)
      order by code`.execute(tx)).rows;
    const country = (await sql<{ c: string | null }>`select country as c from businesses where id = ${bid}::uuid`.execute(tx)).rows[0]?.c ?? null;
    // Jury fix I4 (BOOKS-M5) — the catalogue's products, each with its price where it has one, to pick a line from.
    const products = (await sql<{ id: string; name: string; price: string | null; currency: string | null }>`select id::text as id, name,
        price_usd_per_unit::text as price, currency from products where business_id = ${bid}::uuid and is_active order by lower(name) limit 500`.execute(tx)).rows;
    const terms = await invoiceTermsOf(tx, bid);
    // I2 — customers only (a supplier is not invoiced), active, newest-named first by name.
    const parties = (await sql<{ id: string; code: string; name: string }>`select id::text as id, code, name from parties
      where business_id = ${bid}::uuid and is_active and kind = 'customer' order by lower(name), code`.execute(tx)).rows;
    // Jury fix I9 (BOOKS-9; rule 144) — another currency only where the owner stated a rate into the books' currency:
    // without one the posting is refused (0173), so the form never offers it.
    const rated = (await sql<{ c: string }>`select distinct from_currency as c from owner_rates where business_id = ${bid}::uuid
      and to_currency = ${c.bookCurrency} and from_currency <> ${c.bookCurrency} order by 1`.execute(tx)).rows.map((r) => r.c);
    return { parties, accounts: c.accounts, taxCodes, bookCurrency: c.bookCurrency, salesAccountId: a.salesAccountId, fields: c.fields, country, products, termsDays: terms.days, rated };
  });
  const invoiceRefusedWhy = (locale: Locale, r: { reason: string; detail: string | null }) =>
    r.reason === 'accounts_not_set' ? t(locale, 'books.orders.setFirst')
      : r.reason === 'bank_needed' ? t(locale, 'books.invoice.bankNeeded')
      : r.reason === 'too_much' ? t(locale, 'books.invoice.tooMuch', { owed: r.detail ?? '' })
      : r.reason === 'too_much_refund' ? t(locale, 'books.credit.tooMuchRefund', { owed: r.detail ?? '' })
      : r.reason === 'credit_more_than_left' ? t(locale, 'books.credit.moreThanLeft', { line: r.detail ?? '' })
      : r.reason === 'credit_before_invoice' ? t(locale, 'books.credit.beforeInvoice', { day: r.detail ?? '' })
      : r.reason === 'credit_refused' ? t(locale, 'books.credit.refused')
      : r.reason === 'nothing_to_credit' ? t(locale, 'books.credit.nothing')
      : r.reason === 'not_issued' ? t(locale, 'books.invoice.notIssued')
      : r.reason === 'arrived_missing' ? t(locale, 'books.invoice.arrivedMissing', { currency: r.detail ?? '' })
      : entryRefusedWhy(locale, r as EntryRefusal);
  const invoiceFrom=(req:FastifyRequest):string|undefined=>{const input=(req.method==='GET'?req.query:req.body) as Record<string,unknown>|undefined;return typeof input?.['from']==='string'?invoiceReturnHref(input['from']):undefined;};
  const invoiceContext=(req:FastifyRequest)=>{const from=invoiceFrom(req);return from?{returnHref:from}:{};};
  const invoiceDestination=(req:FastifyRequest,path:string):string=>{const from=invoiceFrom(req);if(!from)return path;const [base,hash]=path.split('#');return base+'?from='+encodeURIComponent(from)+(hash?'#'+hash:'');};
  app.get('/app/books/invoices', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const query=req.query as {q?:unknown;state?:unknown};const q=typeof query.q==='string'?query.q.trim().slice(0,200):'';
    const states=['all','draft','unpaid','overdue','paid','refund_due'] as const;
    const state=states.find(x=>x===query.state)??'all';
    const result = await withTenantTx(deps.db, bid, (tx) => readOverviewInvoices(tx,bid,booksToday(),{q,state,page:overviewPageOf(req)}));
    const href=(n:number)=>'/app/books/invoices?'+new URLSearchParams({q,state,page:String(n)});
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.invoices.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderInvoices(locale,personOf(s),result.rows,{q,state,page:{...result,next:result.next?href(result.next):null,prev:result.prev?href(result.prev):null},returnHref:href(result.page)})}` }));
  });
  app.get('/app/books/invoices/new', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    // I2 — "New invoice" from a customer's page names them.
    const party = String(((req.query ?? {}) as Record<string, unknown>)['party'] ?? '');
    const c = await invoiceChoices(bid);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.invoices.new'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderNewInvoice(locale, c, c.parties.some((p) => p.id === party) ? { party } : {}, [], booksToday(), null, invoiceContext(req))}` }));
  });
  /** A new invoice's draft, or (0216 (a)) a draft saved over. */
  /**
   * The invoice form as posted, read ONCE for both of its uses: Save (below) and the total's preview (F18). The same
   * checks in the same order, so a form the preview can total is a form Save's own checks accept, line for line.
   */
  const readInvoiceForm = async (req: FastifyRequest, bid: BusinessId, locale: Locale) => {
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries((req.body ?? {}) as Record<string, unknown>)) if (typeof v === 'string') values[k] = v.slice(0, k === 'terms' ? 1100 : 300);
    const c = await invoiceChoices(bid);
    const problems: string[] = [];
    const has = (rows: readonly { id: string }[], id: string | undefined) => !!id && rows.some((r) => r.id === id);
    if (!has(c.parties, values['party'])) problems.push(t(locale, 'books.invoice.problem.customer'));
    /* A day that is on the calendar: the shape alone let 2026-13-45 through to the table, which refused it as an error
       page (the UI correction, Block 2's list). The day is read back from the date it names. */
    const iso = (day: string): boolean => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
      if (!m) return false;
      const at = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
      return at.getUTCFullYear() === Number(m[1]) && at.getUTCMonth() === Number(m[2]) - 1 && at.getUTCDate() === Number(m[3]);
    };
    if (!iso(values['issueDate'] ?? '')) problems.push(t(locale, 'books.entry.problem.date'));
    const due = (values['dueDate'] ?? '').trim();
    if (due && (!iso(due) || due < (values['issueDate'] ?? ''))) problems.push(t(locale, 'books.invoice.problem.due'));
    const currency = values['currency'] ?? c.bookCurrency;
    if (!(CURRENCIES as readonly string[]).includes(currency)) problems.push(t(locale, 'books.entry.problem.date'));
    else if (currency !== c.bookCurrency && c.rated && !c.rated.includes(currency)) problems.push(t(locale, 'booksInvoice.noRate', { currency, books: c.bookCurrency }));
    /* A figure the table would refuse is refused HERE, by the table's own rules, with the field named — it used to reach
       the table and come back as an error page (the UI correction's fix rounds, F-5 and R-2). The table is 0184's
       invoice_lines: quantity numeric(18,4) > 0, unit_price numeric(18,4) >= 0, net numeric(18,2). A numeric(18,4)
       column keeps four decimals and fourteen digits before the point, and would ROUND a longer figure: a typed figure
       is never changed without the owner being told (t1r's ruling, 2026-11-13), so a figure with more decimals than
       the column keeps is refused, and one that fits is saved exactly as typed. `price` says which box this is: a
       price may be zero, a quantity may not. */
    const COLUMN_LIMIT = decimal('100000000000000'), NET_LIMIT = decimal('10000000000000000');
    const figure = (raw: string | undefined, n: number, price: boolean): Decimal | null => {
      const r = readTypedAmount((raw ?? '').trim());
      if (r === 'ambiguous') { problems.push(t(locale, 'books.entry.problem.ambiguous', { n })); return null; }
      if (r === null || (!price && signOf(r) === 0)) { problems.push(t(locale, 'books.entry.problem.amount', { n })); return null; }
      if (signOf(r) < 0) { problems.push(t(locale, price ? 'books.invoice.problem.price' : 'books.invoice.problem.quantity', { n })); return null; }
      if (compareDecimal(roundDecimal(r, 4), r) !== 0) { problems.push(t(locale, price ? 'books.invoice.problem.priceDecimals' : 'books.invoice.problem.quantityDecimals', { n })); return null; }
      if (compareDecimal(r, COLUMN_LIMIT) >= 0) { problems.push(t(locale, price ? 'books.invoice.problem.priceLarge' : 'books.invoice.problem.quantityLarge', { n })); return null; }
      return r;
    };
    const lines: { label: string; quantity: Decimal; unitPrice: Decimal; accountId: string; taxCodeId: string | null; discountPercent: Decimal }[] = [];
    for (let i = 0; i < Math.max(formLines(values, INVOICE_FORM_LINES, 'label'), formLines(values, INVOICE_FORM_LINES, 'product')); i++) {
      const n = i + 1;
      // Jury fix I4 (BOOKS-M5) — a product picked for the line gives its name where none was typed, and its price
      // where none was typed and the product is priced in the invoice's currency.
      const product = c.products.find((p) => p.id === values[`product${i}`]);
      if (product && !(values[`label${i}`] ?? '').trim()) values[`label${i}`] = product.name.slice(0, 200);
      if (product && !(values[`price${i}`] ?? '').trim() && product.price !== null && (product.currency ?? c.bookCurrency) === (values['currency'] ?? c.bookCurrency)) values[`price${i}`] = formFigure(product.price);
      if (product && !(values[`quantity${i}`] ?? '').trim()) values[`quantity${i}`] = '1';
      const label = (values[`label${i}`] ?? '').trim();
      if (!label && !(values[`quantity${i}`] ?? '').trim() && !(values[`price${i}`] ?? '').trim()) continue;
      if (!label) { problems.push(t(locale, 'books.invoice.problem.lineLabel', { n })); continue; }
      // 0184: a line's label is 1 to 200 characters (the box stops at 200; a form sent another way is told so).
      if ([...label].length > 200) { problems.push(t(locale, 'books.invoice.problem.labelLong', { n })); continue; }
      const quantity = figure(values[`quantity${i}`], n, false); const unitPrice = figure(values[`price${i}`], n, true);
      const account = values[`account${i}`]; const tax = values[`tax${i}`] || null;
      if (!has(c.accounts, account) || (tax && !has(c.taxCodes, tax))) { problems.push(t(locale, 'books.entry.problem.account', { n })); continue; }
      if (quantity === null || unitPrice === null) continue;
      // The line's net is numeric(18,2): sixteen digits before the point, after its own rounding to the cent.
      if (compareDecimal(roundDecimal(mulDecimal(quantity, unitPrice), 2), NET_LIMIT) >= 0) { problems.push(t(locale, 'books.invoice.problem.lineLarge', { n })); continue; }
      // I4 — a discount in percent: from 0 to under 100, two decimals at most (0267's column).
      const rawDiscount = (values[`discount${i}`] ?? '').trim().replace(/\s*%$/, '');
      const discount = rawDiscount === '' ? decimal('0') : readTypedAmount(rawDiscount);
      if (discount === null || discount === 'ambiguous' || signOf(discount) < 0 || compareDecimal(discount, decimal('100')) >= 0 || compareDecimal(roundDecimal(discount, 2), discount) !== 0) {
        problems.push(t(locale, 'booksInvoiceForm.problem.discount', { n })); continue;
      }
      lines.push({ label, quantity, unitPrice, accountId: account!, taxCodeId: tax, discountPercent: discount });
    }
    if (problems.length === 0 && lines.length === 0) problems.push(t(locale, 'books.invoice.problem.noLines'));
    // 0184: the invoice's own label is 200 characters at most.
    if ([...(values['label'] ?? '').trim()].length > 200) problems.push(t(locale, 'books.invoice.problem.noteLong'));
    // I4 — the customer's order number and the terms printed on the invoice (0267's lengths).
    const poNumber = (values['po'] ?? '').trim(); const terms = (values['terms'] ?? '').trim();
    if ([...poNumber].length > 60) problems.push(t(locale, 'booksInvoiceForm.problem.po'));
    if ([...terms].length > 1000) problems.push(t(locale, 'booksInvoiceForm.problem.terms'));
    const pricesIncludeTax = values['pricesIncludeTax'] === '1';
    return { values, c, problems, lines, due, currency, poNumber: poNumber || null, terms: terms || null, pricesIncludeTax };
  };
  const saveInvoice = async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const editing = (req.params as { id?: string }).id ?? null;
    if (editing !== null && !/^[0-9a-f-]{36}$/i.test(editing)) return reply.callNotFound();
    const locale = localeOf(req);
    const { values, c, problems, lines, due, currency, poNumber, terms, pricesIncludeTax } = await readInvoiceForm(req, bid, locale);
    const again = (list: readonly string[]) => reply.code(422).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, editing ? 'books.draft.editTitle' : 'books.invoices.new'), active: 'settings', bodyHtml: renderNewInvoice(locale, c, values, list, booksToday(), editing, invoiceContext(req)) }));
    if (problems.length > 0) return again(problems);
    const input = { partyId: values['party']!, issueDate: values['issueDate']!, dueDate: due || null, currency, label: (values['label'] ?? '').trim() || null, lines,
      poNumber, terms, pricesIncludeTax };
    const out = await withTenantTx(deps.db, bid, (tx) => (editing ? redraftInvoice(tx, bid, editing, input) : draftInvoice(tx, bid, personOf(s).id, input)));
    if (out.kind === 'refused') return again([entryRefusedWhy(locale, out)]);
    return editing ? flashTo(reply, invoiceDestination(req,`/app/books/invoices/${out.id}`), 'books.flash.draftSaved') : reply.redirect(invoiceDestination(req,`/app/books/invoices/${out.id}`), 303);
  };
  app.post('/app/books/invoices', saveInvoice);
  /**
   * F18 — THE TOTAL WHILE THE FORM IS FILLED. Reads the form exactly as Save does and answers what Save would store for
   * its lines (`previewInvoiceTotals`: the books' own per-line figures), as a fragment the page puts beside Save.
   * It writes nothing. The same role as Save (`BOOKS_ROUTES`: post). A form Save's checks would send back is "not yet",
   * never a guessed figure; the customer and the dates are Save's to check and do not hold a total back.
   */
  app.post('/app/books/invoices/preview', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const f = await readInvoiceForm(req, bid, locale);
    const lineTrouble = f.lines.length === 0 || f.problems.some((p) => p !== t(locale, 'books.invoice.problem.customer') && p !== t(locale, 'books.entry.problem.date') && p !== t(locale, 'books.invoice.problem.due'));
    const currencyOk = (CURRENCIES as readonly string[]).includes(f.currency);
    reply.header('cache-control', 'no-store').type('text/html; charset=utf-8');
    // Wrapped so the page's script takes exactly this element out of the answer and nothing else.
    const body = (inner: string) => `<div data-total-body>${inner}</div>`;
    if (lineTrouble || !currencyOk) return reply.send(body(renderInvoiceTotal(locale, null)));
    const sums = await withTenantTx(deps.db, bid, (tx) => previewInvoiceTotals(tx, bid, f.lines, f.pricesIncludeTax));
    return reply.send(body(renderInvoiceTotal(locale, { ...sums, currency: f.currency })));
  });
  app.post('/app/books/invoices/:id/edit', saveInvoice);
  app.get('/app/books/invoices/:id/edit', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    // F18 — the draft's figures as the books last saved them, shown beside Save (read, never worked out here).
    const [v, saved] = await withTenantTx(deps.db, bid, async (tx) => [await draftInvoiceForm(tx, bid, id), await loadInvoice(tx, bid, id, booksToday())] as const);
    if (!v) return reply.callNotFound();
    const savedTotal = saved ? savedTotalOf(saved) : undefined;
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.draft.editTitle'), active: 'settings',
      bodyHtml: renderNewInvoice(locale, await invoiceChoices(bid), v, [], booksToday(), id, { ...invoiceContext(req), ...(savedTotal ? { savedTotal } : {}) }) }));
  });
  /**
   * Jury fix I4 (DESIGN-M5) — WHAT THE CUSTOMER RECEIVES: the invoice as its PDF, a draft marked as one. Read by anyone
   * who may read the books; nothing is sent. Where the PDF cannot be drawn (a script its font lacks, too many lines),
   * the page says so instead.
   */
  app.get('/app/books/invoices/:id/document.pdf', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const view = await withTenantTx(deps.db, bid, (tx) => invoicePdfViewOf(tx, bid, id, booksToday(), { draft: true }));
    if (!view) return reply.callNotFound();
    const bytes = invoicePdf(view);
    if (!bytes) return flashTo(reply, `/app/books/invoices/${id}`, 'booksSend.flash.noPdf');
    return reply.header('cache-control', 'no-store').header('content-disposition', `inline; filename="${invoicePdfFilename(view.key || 'draft')}"`)
      .type('application/pdf').send(Buffer.from(bytes));
  });
  app.get('/app/books/invoices/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      const v = await loadInvoice(tx, bid, id, booksToday());
      const journals = (await sql<{ id: string; code: string; name: string }>`select id::text as id, code, name from journals
        where business_id = ${bid}::uuid and kind in ('bank', 'cash') order by code`.execute(tx)).rows;
      // 0226 — sending it: the switch, the conversation its order names, and what went before.
      const sendable = v ? await sendableInvoice(tx, bid, id) : null;
      const sending = v ? { on: await invoiceSendingOn(tx, bid), conversationId: sendable?.conversationId ?? null, channel: sendable?.channel ?? null,
        history: await invoiceSendHistory(tx, bid, id), email: sendable?.partyEmail ?? null } : null;
      const paymentLinks=Boolean(deps.stripeConnect)&&(await sql`select 1 from businesses where id=${bid}::uuid and country in ('GB','US') and practice_of is null`.execute(tx)).rows.length>0;
      const links=paymentLinks&&v&&booksMay(personOf(s),'post')?await invoiceLinkState(tx,bid,id):undefined;
      return { v, pay: { journals, accounts: await paymentAccounts(tx, bid) }, sending, paymentLinks, links };
    });
    if (!got.v) return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: got.v.key ?? t(locale, 'books.entry.state.draft'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderInvoice(locale, personOf(s), got.v, got.pay, booksToday(), {...invoiceContext(req), issuer:await loadBusinessProfile(deps.db,s.businessId), ...(got.sending ? { sending: got.sending } : {})})}${renderInvoicePaymentDoor(id,locale,booksMay(personOf(s),'post'),!['draft','discarded'].includes(got.v.status),got.paymentLinks,got.links)}` }));
  });
  /**
   * 0226 — SEND THE INVOICE from its page (the owner's alone): the same one path as from the conversation
   * (`sendInvoiceFrom`, below), the owner told the outcome on the invoice's page.
   */
  app.post('/app/books/invoices/:id/send', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const to = invoiceDestination(req, `/app/books/invoices/${encodeURIComponent(id)}#send`);
    if (!booksMay(personOf(s), 'post')) return flashTo(reply, to, 'invoice.flash.ownerOnly');
    const via = String((req.body as { via?: unknown } | undefined)?.via ?? '');
    const key = await sendInvoiceFrom(bid, id, personOf(s).id, via === 'email' || via === 'chat' ? via : undefined);
    return flashTo(reply, to, key);
  });
  app.post('/app/books/invoices/:id/issue', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const out = await withTenantTx(deps.db, bid, (tx) => issueInvoice(tx, bid, id, personOf(s).id));
    if (out.kind === 'refused') return flashTo(reply, invoiceDestination(req,`/app/books/invoices/${id}`), 'books.flash.invoiceRefused', { why: invoiceRefusedWhy(localeOf(req), out) });
    return flashTo(reply, invoiceDestination(req,`/app/books/invoices/${id}`), 'books.flash.invoiceIssued', { key: out.key });
  });
  app.post('/app/books/invoices/:id/discard', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const done = await withTenantTx(deps.db, bid, (tx) => discardInvoice(tx, bid, id));
    return done ? flashTo(reply, invoiceFrom(req)??'/app/books/invoices', 'books.flash.invoiceDiscarded')
      : flashTo(reply, invoiceDestination(req,`/app/books/invoices/${id}`), 'books.flash.invoiceRefused', { why: t(localeOf(req), 'books.entry.refused.not_a_draft', { detail: '' }) });
  });
  /** C2 — a payment in; D1b — a refund out, to a customer owed it back after a credit note. One handler, one rule. */
  const moneyRoute = (refund: boolean) => async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
    const amount = readTypedAmount(str('amount'));
    const back = (why: string) => flashTo(reply, invoiceDestination(req,`/app/books/invoices/${id}#${refund ? 'refund' : 'pay'}`), 'books.flash.invoiceRefused', { why });
    if (amount === 'ambiguous') return back(t(locale, 'books.entry.problem.ambiguous', { n: 1 }));
    if (amount === null || amount === '0') return back(t(locale, 'books.entry.problem.amount', { n: 1 }));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str('paidOn'))) return back(t(locale, 'books.entry.problem.date'));
    // 0216 (c) — what arrived, where it was another currency (whether it was is the invoice's to say)
    const typed = str('arrived') === '' ? null : readTypedAmount(str('arrived'));
    if (typed === 'ambiguous') return back(t(locale, 'books.entry.problem.ambiguous', { n: 1 }));
    const arrived = typed === '0' ? null : typed;
    const out = await withTenantTx(deps.db, bid, async (tx) => {
      const journal = (await sql<{ n: number }>`select count(*)::int as n from journals where business_id = ${bid}::uuid and id::text = ${str('journal')} and kind in ('bank', 'cash')`.execute(tx)).rows[0]!.n;
      if (journal !== 1) return { kind: 'refused' as const, reason: 'other' as const, detail: null };
      // The form offers these and no other; the route holds it whatever the browser sent.
      if (!(await paymentAccounts(tx, bid)).some((a) => a.id === str('account'))) return { kind: 'refused' as const, reason: 'bank_needed' as const, detail: null };
      return recordPayment(tx, bid, id, personOf(s).id, { paidOn: str('paidOn'), amount, journalId: str('journal'), accountId: str('account'), refund,
        paid: str('paidIn') === '' ? null : { currency: str('paidIn'), amount: arrived } });
    });
    if (out.kind === 'refused') return back(invoiceRefusedWhy(locale, out));
    return flashTo(reply, invoiceDestination(req,`/app/books/invoices/${id}`), refund ? 'books.flash.refundRecorded' : 'books.flash.paymentRecorded');
  };
  app.post('/app/books/invoices/:id/payments', moneyRoute(false));
  app.post('/app/books/invoices/:id/refunds', moneyRoute(true));
  /** D1b — a credit note: drafted from an issued invoice's lines, issued (numbered, posted), or discarded while a draft. */
  const creditForm = async (req: FastifyRequest, reply: FastifyReply, values: Readonly<Record<string, string>>, problems: readonly string[], code = 200,
    editing: { readonly id: string; readonly invoiceId: string } | null = null) => {
    const s = sessionOf(req)!; const bid = bidOf(s)!; const locale = localeOf(req);
    const id = editing?.invoiceId ?? (req.params as { id: string }).id;
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ v: await loadInvoice(tx, bid, id, booksToday()), lines: await creditable(tx, bid, id) }));
    if (!got.v || !got.v.key) return reply.callNotFound();
    // F20 fix — no figure is drawn here: one drawn without the script could not follow an edit (the page asks the
    // preview route as it opens instead).
    return reply.code(code).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.credit.new', { invoice: got.v.key }), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderNewCreditNote(locale, creditInvoiceOf(got.v), got.lines, values, problems, booksToday(), editing?.id ?? null, invoiceContext(req))}` }));
  };
  /**
   * F20 — A CREDIT NOTE'S FORM, READ ONCE: Save and the running total read it here, the same way. Its day, its reason,
   * and each invoice line's quantity given back (qtyN) and price lowered (redN, 0216).
   */
  function readCreditForm(body: unknown, locale: Locale): { values: Record<string, string>; problems: string[]; reason: string; issueDate: string; lines: CreditLineInput[] } {
    const f = (body ?? {}) as Record<string, unknown>;
    const values: Record<string, string> = {};
    for (const [k, v] of Object.entries(f)) if (typeof v === 'string') values[k] = v.trim();
    const problems: string[] = [];
    const reason = (values['reason'] ?? '').slice(0, 200);
    if (!reason) problems.push(t(locale, 'books.credit.problem.reason'));
    const issueDate = values['issueDate'] ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate)) problems.push(t(locale, 'books.entry.problem.date'));
    // each invoice line: a quantity given back (qtyN), a price lowered by an amount (redN, 0216), or both
    const byLine = new Map<number, { quantity: Decimal; reduction: Decimal | null }>();
    for (const [k, v] of Object.entries(values)) {
      const m = /^(qty|red)(\d{1,3})$/.exec(k); if (!m || v === '' || v === '0') continue;
      const q = readTypedAmount(v);
      if (q === 'ambiguous') { problems.push(t(locale, 'books.entry.problem.ambiguous', { n: Number(m[2]) })); continue; }
      if (q === null) { problems.push(t(locale, 'books.entry.problem.amount', { n: Number(m[2]) })); continue; }
      const n = Number(m[2]); const was = byLine.get(n) ?? { quantity: '0' as Decimal, reduction: null };
      byLine.set(n, m[1] === 'qty' ? { ...was, quantity: q } : { ...was, reduction: q });
    }
    const lines = [...byLine].map(([invoiceLineNo, l]) => ({ invoiceLineNo, ...l }));
    return { values, problems, reason, issueDate, lines };
  }
  /** F20 — a line Save would send back holds the running total; the reason and the day are Save's to check and do not. */
  const creditLineTrouble = (locale: Locale, problems: readonly string[]) =>
    problems.some((p) => p !== t(locale, 'books.credit.problem.reason') && p !== t(locale, 'books.entry.problem.date'));
  app.get('/app/books/invoices/:id/credit-notes/new', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!bidOf(s) || !/^[0-9a-f-]{36}$/i.test((req.params as { id: string }).id)) return reply.callNotFound();
    return creditForm(req, reply, {}, []);
  });
  /** A credit note's draft against an issued invoice, or (0216 (a), `editing`) a draft saved over. */
  const saveCredit = (editingNote: boolean) => async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const param = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(param)) return reply.callNotFound();
    const draft = editingNote ? await withTenantTx(deps.db, bid, (tx) => draftCreditForm(tx, bid, param)) : null;
    if (editingNote && !draft) return reply.callNotFound();
    const editing = draft ? { id: param, invoiceId: draft.invoiceId } : null;
    const id = editing?.invoiceId ?? param;
    const { values, problems, reason, issueDate, lines } = readCreditForm(req.body, locale);
    if (problems.length > 0) return creditForm(req, reply, values, problems, 422, editing);
    const out = await withTenantTx(deps.db, bid, (tx) => (editing
      ? redraftCreditNote(tx, bid, editing.id, { issueDate, reason, lines })
      : draftCreditNote(tx, bid, personOf(s).id, { invoiceId: id, issueDate, reason, lines })));
    if (out.kind === 'refused') return creditForm(req, reply, values, [invoiceRefusedWhy(locale, out)], 422, editing);
    return flashTo(reply, invoiceDestination(req,`/app/books/credit-notes/${out.id}`), editing ? 'books.flash.draftSaved' : 'books.flash.creditDrafted');
  };
  app.post('/app/books/invoices/:id/credit-notes', saveCredit(false));
  /**
   * F20 — THE CREDIT WHILE THE FORM IS FILLED. Reads the form exactly as Save does (`readCreditForm`) and answers what
   * Save would store for its lines (`creditPreview`: Save's own `creditLineFigures` over the invoice's lines as
   * `creditable` reads them) and what that does to what the customer still owes, as a fragment the page puts beside Save.
   * It writes nothing: two reads in the workspace's own transaction. The same role as Save (`BOOKS_ROUTES`: post).
   */
  app.post('/app/books/invoices/:id/credit-notes/preview', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const locale = localeOf(req);
    const f = readCreditForm(req.body, locale);
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ v: await loadInvoice(tx, bid, id, booksToday()), lines: await creditable(tx, bid, id) }));
    if (!got.v || !got.v.key || got.v.status === 'draft' || got.v.status === 'discarded') return reply.callNotFound();
    reply.header('cache-control', 'no-store').type('text/html; charset=utf-8');
    return reply.send(`<div data-total-body>${renderCreditTotal(locale, creditLineTrouble(locale, f.problems) ? null : creditPreview(f.lines, got.lines), creditInvoiceOf(got.v))}</div>`);
  });
  app.post('/app/books/credit-notes/:id/edit', saveCredit(true));
  app.get('/app/books/credit-notes/:id/edit', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const draft = await withTenantTx(deps.db, bid, (tx) => draftCreditForm(tx, bid, id));
    if (!draft) return reply.callNotFound();
    return creditForm(req, reply, draft.values, [], 200, { id, invoiceId: draft.invoiceId });
  });
  // Jury fix E10: the credit notes have a list of their own, an entry of Books' menu.
  app.get('/app/books/credit-notes', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const rows = await withTenantTx(deps.db, bid, (tx) => listCreditNotes(tx, bid));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.cn.list'), active: 'books',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderCreditNotesList(locale, rows)}` }));
  });
  // Jury fix E9: the workbook's own Books page (it was a section of the connections settings).
  app.get('/app/books/workbook', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!bidOf(s)) return reply.callNotFound();
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.workbook.title'), active: 'books',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderWorkbookPage(locale, personOf(s))}` }));
  });
  app.get('/app/books/credit-notes/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      const c = await loadCreditNote(tx, bid, (req.params as { id: string }).id);
      return { c, v: c ? await loadInvoice(tx, bid, c.invoiceId, booksToday()) : null };
    });
    const c = got.c;
    if (!c) return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: c.key ?? t(locale, 'books.entry.state.draft'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderCreditNote(locale, personOf(s), c, {...invoiceContext(req), issuer:await loadBusinessProfile(deps.db,s.businessId), ...(got.v ? { creditInvoice: creditInvoiceOf(got.v) } : {})})}` }));
  });
  app.post('/app/books/credit-notes/:id/issue', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const out = await withTenantTx(deps.db, bid, (tx) => issueCreditNote(tx, bid, id, personOf(s).id));
    if (out.kind === 'refused') return flashTo(reply, invoiceDestination(req,`/app/books/credit-notes/${id}`), 'books.flash.invoiceRefused', { why: invoiceRefusedWhy(localeOf(req), out) });
    return flashTo(reply, invoiceDestination(req,`/app/books/credit-notes/${id}`), 'books.flash.creditIssued', { key: out.key });
  });
  app.post('/app/books/credit-notes/:id/discard', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const ok = await withTenantTx(deps.db, bid, (tx) => discardCreditNote(tx, bid, id));
    return flashTo(reply, invoiceDestination(req,`/app/books/credit-notes/${id}`), ok ? 'books.flash.creditDiscarded' : 'books.flash.invoiceRefused', ok ? undefined : { why: t(localeOf(req), 'books.entry.refused.not_a_draft') });
  });
  /**
   * C3 (item 4) — RECONCILIATION. The page is the books' to see; reading a statement in, matching and undoing a match
   * are the owner's. A match is made only here, by a person: the rule only suggests.
   */
  const bankAccountOf = (raw: unknown, accounts: readonly { id: string }[]) => (typeof raw === 'string' && accounts.some((a) => a.id === raw) ? raw : null);
  /**
   * D2 (0189) — CLOSING THE BOOKS: the page is the books' to see (the accountant's too); locking, reopening, opening
   * and closing a year are the owner's, and the database refuses anyone else.
   */
  const closeWhy = (locale: Locale, r: CloseRefusal) => {
    if (r.reason === 'not_clear') {
      const [item, n] = (r.detail ?? ':').split(':');
      return t(locale, 'books.close.refused.not_clear', { item: t(locale, `books.close.item.${item}` as MessageKey), n: n ?? '' });
    }
    return t(locale, `books.close.refused.${r.reason}` as MessageKey, { day: r.detail ?? '' });
  };
  const closeBack = (reply: FastifyReply, out: { kind: string } | CloseRefusal, done: MessageKey, params: Record<string, string | number>, locale: Locale) =>
    out.kind === 'refused' ? flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: closeWhy(locale, out as CloseRefusal) })
      : flashTo(reply, '/app/books/year-end', done, params);
  app.get('/app/books/year-end', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const today = booksToday();
    const asked = (req.query as { month?: unknown }).month;
    const prev = new Date(`${today.slice(0, 7)}-01T12:00:00Z`); prev.setUTCMonth(prev.getUTCMonth() - 1);
    const month = typeof asked === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : prev.toISOString().slice(0, 7);
    const end = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ state: await closeState(tx, bid), checklist: await closeChecklistFor(tx, bid, end), gaps: await statementGaps(tx, bid, end) }));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.close.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderClose(locale, personOf(s), { ...got.state, month, monthEnd: end, checklist: got.checklist, today, statementGaps: got.gaps })}` }));
  });
  app.get('/app/settings/books/starting-balances', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const today = booksToday();
    const asked = (req.query as { month?: unknown }).month;
    const prev = new Date(`${today.slice(0, 7)}-01T12:00:00Z`); prev.setUTCMonth(prev.getUTCMonth() - 1);
    const month = typeof asked === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : prev.toISOString().slice(0, 7);
    const end = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ state: await closeState(tx, bid), checklist: await closeChecklistFor(tx, bid, end), sb: await startingBalancesOf(tx, bid) }));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'booksArea.opening'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderStartingBalances(locale, personOf(s), { ...got.state, today }, got.sb)}` }));
  });
  // Jury fix I7 (BOOKS-12, 0269; rule 144) — the starting balances posted as the opening entry, or "started with nothing".
  app.post('/app/books/closing/starting-balances', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
    const money: Record<string, string> = {};
    for (const [k, v] of Object.entries(f)) if (k.startsWith('m_') && typeof v === 'string') money[k.slice(2)] = v;
    const out = await withTenantTx(deps.db, bid, (tx) => postStartingBalances(tx, bid, personOf(s).id, { money,
      receivable: str('receivable'), payable: str('payable'), payableAccount: str('payableAccount'), loans: str('loans'), loansAccount: str('loansAccount'), equityAccount: str('equityAccount') }));
    const back = '/app/settings/books/starting-balances#balances';
    if (out.kind === 'posted') return flashTo(reply, back, 'booksStart.flash.posted', { key: out.key });
    const why = out.kind === 'bad' ? t(locale, `booksStart.why.${out.why}` as MessageKey) : t(locale, 'booksStart.why.refused', { reason: out.reason });
    return flashTo(reply, back, 'booksStart.flash.bad', { why });
  });
  app.post('/app/books/closing/start-nothing', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    await withTenantTx(deps.db, bid, (tx) => startWithNothing(tx, bid, personOf(s).id));
    return flashTo(reply, '/app/settings/books/starting-balances#balances', 'booksStart.flash.none');
  });
  const closeForm = (req: FastifyRequest) => {
    const f = (req.body ?? {}) as Record<string, unknown>;
    return (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
  };
  const isDayStr = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
  app.post('/app/books/closing/lock', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    if (!isDayStr(str('day'))) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.entry.problem.date') });
    const out = await withTenantTx(deps.db, bid, (tx) => lockTo(tx, bid, str('day'), personOf(s).id));
    return closeBack(reply, out, 'books.flash.locked', { day: show.dateYear(locale, new Date(`${str('day')}T12:00:00Z`)) }, locale);
  });
  app.post('/app/books/closing/reopen', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    const day = str('day') === '' ? null : str('day');
    if (day !== null && !isDayStr(day)) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.entry.problem.date') });
    if (!/^[0-9a-f-]{36}$/i.test(str('year'))) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.close.refused.not_open') });
    // D10 — the year's own lock, moved back; the database refuses it below the start or past Avis 24's ceiling
    const out = await withTenantTx(deps.db, bid, (tx) => reopenTo(tx, bid, str('year'), day, personOf(s).id, str('reason').slice(0, 300)));
    return closeBack(reply, out, 'books.flash.reopened', {}, locale);
  });
  /** D10 (0211) — the books begin: once, the day and the period length, the owner's (the database's rule). */
  app.post('/app/books/closing/start', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    if (!isDayStr(str('day'))) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.entry.problem.date') });
    const length = str('length') === 'quarter' ? 'quarter' : 'month';
    const out = await withTenantTx(deps.db, bid, (tx) => startBooks(tx, bid, str('day'), length, personOf(s).id));
    return closeBack(reply, out, 'books.flash.booksStarted', { day: show.dateYear(locale, new Date(`${str('day')}T12:00:00Z`)) }, locale);
  });
  app.post('/app/books/closing/open-year', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    if (!isDayStr(str('startsOn')) || !isDayStr(str('endsOn'))) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.close.refused.bad_year') });
    const out = await withTenantTx(deps.db, bid, (tx) => openYear(tx, bid, str('startsOn'), str('endsOn')));
    return closeBack(reply, out, 'books.flash.yearOpened', {}, locale);
  });
  app.post('/app/books/closing/journal', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const out = await withTenantTx(deps.db, bid, (tx) => addClosingJournal(tx, bid, t(locale, 'books.close.journalName')));
    return closeBack(reply, out, 'books.flash.journalAdded', {}, locale);
  });
  /** 0216 (f) — the opening entry's own journal (AN), for a chart that has none. */
  app.post('/app/books/closing/opening-journal', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const out = await withTenantTx(deps.db, bid, (tx) => addOpeningJournal(tx, bid, t(locale, 'books.close.openingName')));
    return closeBack(reply, out, 'books.flash.journalAdded', {}, locale);
  });
  app.post('/app/books/closing/year', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    const uuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
    if (!uuid(str('year')) || !uuid(str('result')) || !uuid(str('journal'))) return flashTo(reply, '/app/books/year-end', 'books.flash.closeRefused', { why: t(locale, 'books.close.refused.other') });
    const out = await withTenantTx(deps.db, bid, async (tx) => {
      const y = (await sql<{ s: string; e: string }>`select starts_on::text as s, ends_on::text as e from fiscal_years where business_id = ${bid}::uuid and id = ${str('year')}::uuid`.execute(tx)).rows[0];
      if (!y) return { kind: 'refused' as const, reason: 'not_open' as const, detail: null };
      return closeYear(tx, bid, { yearId: str('year'), resultAccountId: str('result'), journalId: str('journal'), by: personOf(s).id,
        label: t(locale, 'books.close.entryLabel', { from: y.s, to: y.e }), ref: `CLOSE-${y.e}` });
    });
    return closeBack(reply, out, 'books.flash.yearClosed', {}, locale);
  });
  /**
   * D3 (item 2) — THE ACCOUNTANT PACK for a period: the trial balance, the journal, the general ledger and the tax
   * by code, one workbook; each sheet prints whose books, the period, when and by what, and its page numbers.
   */
  app.get('/app/books/pack.xlsx', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) return flashTo(reply, '/app/books/trial-balance', 'data.export.flash.tooMany');
    const locale = localeOf(req);
    const q = req.query as { from?: unknown; to?: unknown };
    const day = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
    const made = new Date();
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      const period = day(q.from) && day(q.to) && q.from <= q.to ? { from: q.from as string, to: q.to as string } : await defaultPeriod(tx, bid, booksToday());
      return { period, trial: await trialBalanceOf(tx, bid, period), data: await packData(tx, bid, period),
        entity: (await sql<{ n: string }>`select name as n from businesses where id = ${bid}::uuid`.execute(tx)).rows[0]?.n ?? '',
        currency: (await sql<{ c: string }>`select books_currency(${bid}::uuid) as c`.execute(tx)).rows[0]!.c };
    });
    const w = (k: string) => t(locale, k as MessageKey);
    const words: PackWords = {
      sheets: { about: w('books.pack.sheet.about'), trial: w('books.trial.title'), journal: w('books.pack.sheet.journal'), ledger: w('books.pack.sheet.ledger'), tax: w('books.pack.sheet.tax') },
      about: { entity: w('books.pack.about.entity'), period: w('books.pack.about.period'), made: w('books.pack.about.made'), software: w('books.pack.about.software'),
        currency: w('books.pack.about.currency'), note: w('books.pack.about.note') },
      col: { journal: w('books.entry.journal'), journalName: w('books.pack.col.journalName'), number: w('books.entry.number'), date: w('books.entry.date'),
        document: w('books.entry.document'), documentDate: w('books.entry.documentDate'), account: w('books.entry.account'), accountName: w('books.pack.col.accountName'),
        party: w('books.entry.party'), partyName: w('books.pack.col.partyName'), label: w('books.entry.label'), debit: w('books.entry.debit'), credit: w('books.entry.credit'),
        currency: w('books.entry.currency'), foreign: w('books.pack.col.foreign'), posted: w('books.pack.col.posted'), balance: w('books.pack.col.balance'),
        openingDebit: w('books.pack.col.openingDebit'), openingCredit: w('books.pack.col.openingCredit'), periodDebit: w('books.pack.col.periodDebit'),
        periodCredit: w('books.pack.col.periodCredit'), closingDebit: w('books.pack.col.closingDebit'), closingCredit: w('books.pack.col.closingCredit'),
        code: w('books.party.code'), rate: w('books.pack.col.rate'), kind: w('books.pack.col.kind'), base: w('books.pack.col.base'), tax: w('books.pack.col.tax') },
      opening: w('books.pack.opening'), closing: w('books.pack.closing'), total: w('books.entry.total'), earlier: w('books.trial.earlier'), taxAccounts: w('books.pack.taxAccounts'),
    };
    const commit = readDeployment(process.env, made, 0).commit;
    const software = `Nomi · ${commit ? `build ${commit}` : 'local build'} · schema ${REQUIRED_SCHEMA_VERSION}`;
    const madeAt = `${made.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
    const sheets = accountantPack({ entity: got.entity, from: got.period.from, to: got.period.to, madeAt, software, currency: got.currency,
      trial: got.trial, lines: got.data.lines, taxes: got.data.taxes, taxAccounts: got.data.taxAccounts }, words);
    const file = xlsxWrite(sheets.map((sh) => ({ name: sh.name.slice(0, 31), rows: sh.rows,
      print: { left: got.entity, centre: sh.title, right: `${got.period.from} – ${got.period.to}`, footLeft: `${software} · ${madeAt}` } })));
    return reply.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('content-disposition', `attachment; filename="accountant-pack-${got.period.from}-${got.period.to}.xlsx"`)
      .header('cache-control', 'no-store').send(file);
  });
  /**
   * D6 (item 7; 0191) — THE BOOKS' PAPERS: kept sealed in the workspace's residency (A4), read on request where a reader
   * is configured (each read one of the day's photo reads), and drafted from — once, by the owner, never posted here.
   */
  const PAPER_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
  type PaperType = (typeof PAPER_TYPES)[number];
  const looksLike = (b: Buffer, mt: PaperType) => mt === 'application/pdf' ? b.subarray(0, 5).toString('latin1') === '%PDF-'
    : mt === 'image/png' ? b.subarray(0, 4).toString('hex') === '89504e47' : mt === 'image/jpeg' ? b.subarray(0, 2).toString('hex') === 'ffd8'
    : b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP';
  app.get('/app/books/spending', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const asked=(req.query as {state?:unknown}).state;
    const states=['pending','unread','problem','ready','draft','posted','set_aside'] as const;const state=states.find(x=>x===asked);
    // 0227 (Block 2 PR 3) — the owner's spending book above the papers: what waits for a tick, a bill, what is unpaid, the schedule, the categories.
    const book = asked==='history' ? '' : await withTenantTx(deps.db, bid, async (tx) => {
      const today = await spendingToday(tx, bid);
      const monthFrom = `${today.slice(0, 7)}-01`;
      const choices = await spendingChoices(tx, bid);
      // 0238 — "Record as a cost" from Results: the form filled from Meta's figure, marked estimated. The owner's only.
      const ads = booksMay(personOf(s), 'post') ? adsAsked((req.query as { ads?: unknown }).ads) : null;
      const offer = ads ? await recordOffer(tx, bid, ads.month, ads.platform) : null;
      let prefill: BillPrefill | undefined;
      if (ads && offer && offer !== 'recorded') {
        const place = placeName('en', offer.platform);
        const sameCurrency = offer.currency === choices.bookCurrency;
        const typed = readTypedAmount(offer.amount);
        const exact = sameCurrency && typed !== null && typed !== 'ambiguous' && typed === parseDecimal(offer.amount);
        const last = monthDays(offer.month)!.last;
        prefill = { ads: `${offer.month}.${offer.platform}`, label: t('en', 'adSpend.prefill.label', { platform: place, month: offer.month }),
          date: last < today ? last : today, gross: exact ? offer.amount : null,
          notes: [t(locale, 'adSpend.prefill.estimated', { platform: place, month: offer.month, amount: ((m) => (m ? show.money(locale, m) : `${offer.currency} ${offer.amount}`))(moneyFromRow(offer.amount, offer.currency)) }),
            ...(sameCurrency ? [] : [t(locale, 'adSpend.prefill.otherCurrency', { currency: offer.currency, books: choices.bookCurrency })])] };
      }
      // F23 fix — "Record it as a cost" from a bank line nothing matched: the form filled from the line's own date,
      // words and amount, paid from its account, so the bill's entry is matched to the line as it is recorded (Block 5).
      // Only money out, only a line still open, only from an account the bill can be paid from; anything else is the
      // plain form. The owner's only.
      const q = req.query as { bankLine?: unknown; account?: unknown; seen?: unknown };
      const uuidOf = (x: unknown) => (typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x) ? x : null);
      const bankLine = !ads && booksMay(personOf(s), 'post') ? uuidOf(q.bankLine) : null;
      const bankAccount = bankLine ? uuidOf(q.account) : null;
      if (bankLine && bankAccount && choices.payAccounts.some((a) => a.id === bankAccount)) {
        const [l] = await openLines(tx, bid, bankAccount, bankLine);
        if (l && signOf(l.amount) < 0) {
          const gross = String(l.amount).replace(/^-/, '');
          const sameCurrency = l.currency === choices.bookCurrency;
          // a form sent back after a refusal keeps the count it was first drawn with, so a stale form stays stale
          const seen = typeof q.seen === 'string' && /^\d{1,6}$/.test(q.seen) ? Number(q.seen) : await lineMatchCount(tx, bid, l.id);
          prefill = { bank: { line: l.id, account: bankAccount, seen }, label: (l.wording ?? '').slice(0, 200), date: l.bookedOn, gross: sameCurrency ? gross : null,
            notes: [t(locale, sameCurrency ? 'booksSpending.fromBank.note' : 'booksSpending.fromBank.noteOther', { date: booksDay(locale, l.bookedOn), amount: ((m) => (m ? show.money(locale, m) : `${l.currency} ${gross}`))(moneyFromRow(gross, l.currency)) }),
              ...(sameCurrency ? [] : [t(locale, 'booksSpending.fromBank.otherCurrency', { currency: l.currency, books: choices.bookCurrency })])] };
        }
      }
      return renderSpendingBook(locale, personOf(s), { today, monthFrom, proposals: await waitingProposals(tx, bid), unpaid: await unpaidBills(tx, bid), recurring: await listRecurring(tx, bid), spentThisMonth: await spentBetween(tx, bid, monthFrom, today), ...(prefill ? { prefill } : {}) }, choices);
    });
    // F24 (UI correction, Block 5) — the page's title first, the spending book under it, then the receipts.
    const body=asked==='history'?renderBooksHistory(locale,await withTenantTx(deps.db,bid,tx=>readOverviewHistoryPapers(tx,bid,{page:overviewPageOf(req)}))):renderSpending(locale,personOf(s),await withTenantTx(deps.db,bid,tx=>readOverviewPapers(tx,bid,{page:overviewPageOf(req),...(state?{state}:{})})),Boolean(deps.documents),{...(state?{state}:{}),returnHref:req.url,book});
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.papers.title'), active: 'settings',bodyHtml:flashBanner(takeFlash(req,reply))+(asked==='history'?book:'')+body}));
  });

  // ── 0227 · the spending book's writes (the owner's, `booksMay 'post'`) ───────────────────────────────────────────
  const spendingOwner = async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) { void reply.redirect('/login'); return null; }
    const bid = bidOf(s); if (!bid) { void reply.callNotFound(); return null; }
    if (!booksMay(personOf(s), 'post')) { void flashTo(reply, '/app/books/spending', 'staff.notAllowed'); return null; }
    return { s, bid };
  };
  const spendingWhy = (locale: Locale, out: { kind: 'refused'; reason: string; detail: string | null } | EntryRefusal): string =>
    out.reason === 'choices' || out.reason === 'supplier' || out.reason === 'pay_account' || out.reason === 'ref_and_no_number' || out.reason === 'noref_typed' ? t(locale, `booksSpending.refused.${out.reason}` as MessageKey)
    : out.reason === 'tax_account' ? t(locale, 'booksSpending.refused.tax_account', { code: out.detail ?? '' })
    : entryRefusedWhy(locale, out as EntryRefusal);
  app.post('/app/books/spending/bills', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const locale = localeOf(req);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
    // Block 5 — a uuid's own shape, in lower case: 36 dashes passed the old test and broke the line's lookup (a 500),
    // and an upper-case account id recorded the bill, then went to a bank page that compares ids exactly (a 404).
    const uuid = (k: string) => (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str(k)) ? str(k).toLowerCase() : null);
    const gross = readTypedAmount(str('gross'));
    const date = dayOf(str('date'));
    // F23 fix — the bank line a bill is recorded from, when it came from one (see the redirects below).
    const fromBank = typeof f['ads'] !== 'string' && uuid('bankLine') && uuid('bankAccount') ? { line: uuid('bankLine')!, account: uuid('bankAccount')! } : null;
    const seenIn = /^\d{1,6}$/.test(str('bankSeen')) ? Number(str('bankSeen')) : null;
    const billForm = fromBank ? `/app/books/spending?${new URLSearchParams({ bankLine: fromBank.line, account: fromBank.account, ...(seenIn === null ? {} : { seen: String(seenIn) }) })}#bill` : '/app/books/spending#bill';
    // Block 5 — the line first: a form whose line was matched (or matched and set aside) while it was open is told so
    // before any typo of its own, never sent back to a form that hides it. Checked again under the lock below.
    const before = fromBank ? await withTenantTx(deps.db, got.bid, (tx) => lineForBill(tx, got.bid, fromBank.account, fromBank.line, seenIn)) : null;
    if (before === 'matched') return flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank!.account })}`, 'booksSpending.flash.lineMatched');
    if (before === 'changed') return flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank!.account })}#bank-line-${fromBank!.line}`, 'booksSpending.flash.lineChanged');
    if (gross === null || gross === 'ambiguous' || signOf(gross) <= 0 || !date) return flashTo(reply, billForm, 'booksSpending.flash.billRefused', { why: t(locale, 'booksSpending.refused.amount') });
    const noNumber = str('noref') === '1';
    // 0238 — a bill from "Record as a cost": the same writer, then the link in the same transaction, so the month and
    // placement are never offered (or recorded) twice. An offer already recorded, or gone, posts nothing.
    const ads = typeof f['ads'] === 'string' && str('ads') !== '' ? adsAsked(str('ads')) : undefined;
    if (ads === null) return flashTo(reply, '/app/results#ad-spend', 'adSpend.flash.recordRefused');
    // Block 5 — every "none" of the form sends an empty value, so a chosen field that is not an id was made by hand:
    // refused, never read as "none" (a garbled tax code would otherwise post the bill untaxed).
    if (['supplier', 'tax', 'category', 'account', 'payFrom'].some((k) => str(k) !== '' && uuid(k) === null))
      return flashTo(reply, ads ? `/app/books/spending?ads=${encodeURIComponent(`${ads.month}.${ads.platform}`)}#bill` : billForm, 'booksSpending.flash.billRefused', { why: t(locale, 'booksSpending.refused.choices') });
    // Block 5 — the line must be this workspace's, on that account: a line it does not hold (another workspace's, or
    // gone) makes this a plain bill, back to Spending, never a redirect to a bank page that is not there. A line that was
    // matched while the form was open is refused: its money is already in the books, and a bill would count it twice.
    let backToLine = false;
    const out = await withTenantTx(deps.db, got.bid, async (tx) => {
      const line = fromBank ? await lineForBill(tx, got.bid, fromBank.account, fromBank.line, seenIn) : null;
      if (line === 'matched') return { kind: 'line_matched' as const };
      if (line === 'changed') return { kind: 'line_changed' as const };
      backToLine = line === 'open';
      let offer: Awaited<ReturnType<typeof recordOffer>> = null;
      if (ads) {
        await lockAdRecord(tx, got.bid);
        offer = await recordOffer(tx, got.bid, ads.month, ads.platform);
        if (!offer || offer === 'recorded') return { kind: 'ads_refused' as const };
      }
      const r = await recordBill(tx, got.bid, personOf(got.s).id, { date, label: str('label'), documentRef: str('ref'), noNumber, gross, supplierId: uuid('supplier'), newSupplier: str('newSupplier') || null,
        taxCodeId: uuid('tax'), categoryId: uuid('category'), accountId: uuid('account'), payFromAccountId: uuid('payFrom') });
      if (r.kind === 'posted' && offer) await linkRecorded(tx, got.bid, offer, r.billId, personOf(got.s).id);
      // Block 5 (the owner's choice, 2026-11-21) — recorded from an open line, the bill is matched to it in the same
      // step, so the line can never be matched again to a second entry for the same money.
      if (r.kind === 'posted' && fromBank && backToLine)
        return { ...r, matched: await matchBillToLine(tx, got.bid, personOf(got.s).id, fromBank.line, fromBank.account, r.entryId) };
      return r;
    });
    if (out.kind === 'ads_refused') return flashTo(reply, '/app/results#ad-spend', 'adSpend.flash.recordRefused');
    if (out.kind === 'line_matched') return flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank!.account })}`, 'booksSpending.flash.lineMatched');
    if (out.kind === 'line_changed') return flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank!.account })}#bank-line-${fromBank!.line}`, 'booksSpending.flash.lineChanged');
    if (out.kind === 'posted' && ads) return flashTo(reply, '/app/results#ad-spend', 'adSpend.flash.recorded', { key: out.key });
    // F23 fix — a bill recorded from a bank line goes back to the bank page: matched to the line, or, when it could not
    // be (paid from another account, another amount), to the line, still open. A refused one goes back to the filled form.
    if (fromBank && backToLine && out.kind === 'posted' && 'matched' in out && out.matched)
      return flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank.account })}#bank-matched`, noNumber ? 'booksSpending.flash.billMatchedNoRef' : 'booksSpending.flash.billMatched', { key: out.key, ref: out.documentRef });
    if (fromBank && backToLine) return out.kind === 'posted'
      ? flashTo(reply, `/app/books/bank?${new URLSearchParams({ account: fromBank.account })}#bank-line-${fromBank.line}`, noNumber ? 'booksSpending.flash.billPostedNoRef' : 'booksSpending.flash.billPosted', { key: out.key, ref: out.documentRef })
      : flashTo(reply, billForm, 'booksSpending.flash.billRefused', { why: spendingWhy(locale, out) });
    return out.kind === 'posted' ? flashTo(reply, '/app/books/spending#unpaid', noNumber ? 'booksSpending.flash.billPostedNoRef' : 'booksSpending.flash.billPosted', { key: out.key, ref: out.documentRef })
      : flashTo(reply, ads ? `/app/books/spending?ads=${encodeURIComponent(`${ads.month}.${ads.platform}`)}#bill` : '/app/books/spending#bill', 'booksSpending.flash.billRefused', { why: spendingWhy(locale, out) });
  });
  app.post('/app/books/spending/bills/:id/pay', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const f = (req.body ?? {}) as Record<string, string | undefined>;
    const date = dayOf(String(f['date'] ?? '')); const account = String(f['account'] ?? '');
    if (!date || !/^[0-9a-f-]{36}$/i.test(account) || !/^[0-9a-f-]{36}$/i.test(id)) return flashTo(reply, '/app/books/spending#unpaid', 'booksSpending.flash.billRefused', { why: t(locale, 'booksSpending.refused.pay_account') });
    const out = await withTenantTx(deps.db, got.bid, (tx) => payBill(tx, got.bid, personOf(got.s).id, id, account, date));
    return out.kind === 'posted' ? flashTo(reply, '/app/books/spending#unpaid', 'booksSpending.flash.paid', { key: out.key })
      : flashTo(reply, '/app/books/spending#unpaid', 'booksSpending.flash.billRefused', { why: spendingWhy(locale, out) });
  });
  app.post('/app/books/spending/categories', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const f = (req.body ?? {}) as Record<string, string | undefined>;
    const account = String(f['account'] ?? '');
    const r = /^[0-9a-f-]{36}$/i.test(account) ? await withTenantTx(deps.db, got.bid, (tx) => addCategory(tx, got.bid, String(f['name'] ?? ''), account)) : 'refused';
    return flashTo(reply, '/app/books/spending#categories', r === 'added' ? 'booksSpending.flash.categoryAdded' : 'booksSpending.flash.categoryRefused');
  });
  app.post('/app/books/spending/categories/:id/archive', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const id = (req.params as { id: string }).id;
    const ok = /^[0-9a-f-]{36}$/i.test(id) && await withTenantTx(deps.db, got.bid, (tx) => archiveCategory(tx, got.bid, id));
    return flashTo(reply, '/app/books/spending#categories', ok ? 'booksSpending.flash.categoryRemoved' : 'booksSpending.flash.categoryRefused');
  });
  app.post('/app/books/spending/recurring', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
    const uuid = (k: string) => (/^[0-9a-f-]{36}$/i.test(str(k)) ? str(k) : null);
    const amount = readTypedAmount(str('amount')); const firstOn = dayOf(str('firstOn')); const every = str('every');
    if (amount === null || amount === 'ambiguous' || signOf(amount) <= 0 || !firstOn || !isEvery(every)) return flashTo(reply, '/app/books/spending#recurring', 'booksSpending.flash.recurringRefused');
    const r = await withTenantTx(deps.db, got.bid, (tx) => addRecurring(tx, got.bid, personOf(got.s).id, { label: str('label'), amount, every, firstOn, taxCodeId: uuid('tax'), categoryId: uuid('category'),
      accountId: uuid('account'), supplierId: uuid('supplier'), newSupplier: str('newSupplier') || null, payFromAccountId: uuid('payFrom') }));
    return flashTo(reply, '/app/books/spending#recurring', r === 'added' ? 'booksSpending.flash.recurringAdded' : 'booksSpending.flash.recurringRefused');
  });
  app.post('/app/books/spending/recurring/:id/archive', async (req, reply) => {
    const got = await spendingOwner(req, reply); if (!got) return reply;
    const id = (req.params as { id: string }).id;
    const ok = /^[0-9a-f-]{36}$/i.test(id) && await withTenantTx(deps.db, got.bid, (tx) => archiveRecurring(tx, got.bid, id));
    return flashTo(reply, '/app/books/spending#recurring', ok ? 'booksSpending.flash.recurringStopped' : 'booksSpending.flash.recurringRefused');
  });
  for (const decision of ['post', 'skip'] as const) {
    app.post(`/app/books/spending/proposals/:id/${decision}`, async (req, reply) => {
      const got = await spendingOwner(req, reply); if (!got) return reply;
      const locale = localeOf(req);
      const id = (req.params as { id: string }).id;
      if (!/^[0-9a-f-]{36}$/i.test(id)) return flashTo(reply, '/app/books/spending#waiting', 'booksSpending.flash.proposalGone');
      const out = await withTenantTx(deps.db, got.bid, (tx) => decideProposal(tx, got.bid, personOf(got.s).id, id, decision));
      if (out.kind === 'skipped') return flashTo(reply, '/app/books/spending#waiting', 'booksSpending.flash.skipped');
      if (out.kind === 'posted') return flashTo(reply, '/app/books/spending#unpaid', 'booksSpending.flash.billPosted', { key: out.key });
      return out.reason === 'choices' && out.detail === null && decision === 'post'
        ? flashTo(reply, '/app/books/spending#waiting', 'booksSpending.flash.billRefused', { why: spendingWhy(locale, out) })
        : flashTo(reply, '/app/books/spending#waiting', 'booksSpending.flash.proposalGone');
    });
  }
  app.post('/app/books/papers', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    if (!deps.documents) return flashTo(reply, '/app/books/spending', 'books.flash.paperRefused');
    let got: { bytes: Buffer; mt: string; name: string } | null = null;
    try { const f = await req.file(); if (f) got = { bytes: await f.toBuffer(), mt: f.mimetype, name: f.filename || 'paper' }; } catch { got = null; }
    const mt = got && (PAPER_TYPES as readonly string[]).includes(got.mt) ? (got.mt as PaperType) : null;
    if (!got || !mt || got.bytes.length === 0 || !looksLike(got.bytes, mt)) return flashTo(reply, '/app/books/spending', 'books.flash.paperRefused');
    const stored = await withTenantTx(deps.db, bid, (tx) => deps.documents!.put(tx, { businessId: bid, name: got!.name.slice(0, 200), mediaType: mt, bytes: got!.bytes, by: personOf(s).id }));
    return flashTo(reply, `/app/books/spending/${stored.id}`, 'books.flash.paperKept');
  });
  const paperChoices = async (tx: Tx, bid: string): Promise<PaperChoices> => {
    const c = await entryChoices(tx, bid);
    const one = async (q: ReturnType<typeof sql<{ id: string }>>) => (await q.execute(tx)).rows[0]?.id ?? null;
    return {
      journals: c.journals, accounts: c.accounts,
      parties: (await sql<{ id: string; code: string; name: string }>`select id::text as id, code, name from parties where business_id = ${bid}::uuid
        and is_active and kind in ('supplier', 'other') order by code`.execute(tx)).rows,
      taxCodes: (await sql<{ id: string; code: string; label: string; rate: string }>`select id::text as id, code, label, rate::text as rate from tax_codes where business_id = ${bid}::uuid
        and kind = 'deductible' order by code`.execute(tx)).rows,
      // Jury fix I8 (BOOKS-M14; rule 144) — what a read receipt proposes: each supplier's most-used cost account on its
      // posted entries. A proposal only: the owner still chooses, and nothing read is posted from the page.
      supplierAccounts: Object.fromEntries((await sql<{ party: string; account: string }>`select distinct on (p.party) p.party::text as party, x.account_id::text as account
          from (select distinct l.entry_id, l.party_id as party from journal_lines l join journal_entries e on e.id = l.entry_id
                 where e.business_id = ${bid}::uuid and e.state = 'posted' and l.party_id is not null) p
          join journal_lines x on x.entry_id = p.entry_id join accounts a on a.id = x.account_id and a.kind = 'expense'
         group by p.party, x.account_id order by p.party, count(*) desc, x.account_id`.execute(tx)).rows.map((r) => [r.party, r.account])),
      // the suppliers' account of the workspace's chart: Morocco's 4411, else the UK / US 2000 (as Spending's bills do)
      payableDefault: await one(sql<{ id: string }>`select id::text as id from accounts where business_id = ${bid}::uuid and is_active
          and code in ('4411', '2000') order by case code when '4411' then 0 else 1 end limit 1`),
      purchasesDefault: await one(sql<{ id: string }>`select id::text as id from journals where business_id = ${bid}::uuid and kind = 'purchases' order by code limit 1`),
    };
  };
  app.get('/app/books/spending/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const id=(req.params as {id:string}).id;
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ p: await paperOf(tx, bid, id), c: await paperChoices(tx, bid), work:await readOverviewPaper(tx,bid,id) }));
    if (!got.p) return reply.callNotFound();
    const canRead = got.p.mediaType !== 'application/pdf' || Boolean(deps.pdfReadable);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: got.p.name, active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderPaper(locale, personOf(s), got.p, got.c, { available: Boolean(deps.documentReader), canRead },{...entryContext(req),previewHref:`/app/books/spending/${id}/preview`,...(got.work?{state:got.work.state,entryId:got.work.entryId}:{})})}` }));
  });
  app.get('/app/books/spending/:id/draft',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid)return reply.callNotFound();const locale=localeOf(req);const id=(req.params as {id:string}).id;
    const asked=(req.query as {entry?:unknown}).entry;
    if(asked!==undefined&&(typeof asked!=='string'||!/^[0-9a-f-]{36}$/i.test(asked)))return reply.callNotFound();
    const got=await withTenantTx(deps.db,bid,async(tx)=>{
      const p=await paperOf(tx,bid,id),work=await readOverviewPaper(tx,bid,id);const entryId=typeof asked==='string'?asked:work?.entryId;
      if(!p||!entryId||!(p.entryId===entryId||p.readings.some(r=>r.entryId===entryId)))return null;
      const entry=await loadEntry(tx,bid,entryId);return entry?{p,entry,choices:await entryChoices(tx,bid),values:await draftEntryForm(tx,bid,entry.id)??{}}:null;
    });
    if(!got)return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.draft'),active:'settings',bodyHtml:flashBanner(takeFlash(req,reply))+renderSpendingDraft(locale,personOf(s),got.p,got.entry,got.choices,got.values,[],booksToday(),{...entryContext(req),previewHref:`/app/books/spending/${got.p.id}/preview`})}));
  });
  app.get('/app/books/spending/:id/preview',async(req,reply)=>{
    const s=sessionOf(req);if(!s)return reply.redirect('/login');const bid=bidOf(s);if(!bid||!deps.documents)return reply.callNotFound();
    const id=(req.params as {id:string}).id;if(!/^[0-9a-f-]{36}$/i.test(id))return reply.callNotFound();
    const doc=await withTenantTx(deps.db,bid,tx=>deps.documents!.open(tx,id));
    if(!doc||!(PAPER_TYPES as readonly string[]).includes(doc.mediaType)||!looksLike(doc.bytes,doc.mediaType as PaperType))return reply.callNotFound();
    return reply.type(doc.mediaType).header('content-disposition',`inline; filename="${doc.name.replace(/["\\\r\n]/g,'_')}"`).header('x-content-type-options','nosniff').header('content-security-policy',"default-src 'none'; frame-ancestors 'self'; sandbox").header('cache-control','no-store').send(doc.bytes);
  });
  app.get('/app/books/papers/:id/file', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid || !deps.documents) return reply.callNotFound();
    const doc = await withTenantTx(deps.db, bid, (tx) => deps.documents!.open(tx, (req.params as { id: string }).id));
    if (!doc) return reply.callNotFound();
    return reply.type(doc.mediaType).header('content-disposition', `attachment; filename="${doc.name.replace(/["\\\r\n]/g, '_')}"`)
      .header('cache-control', 'no-store').send(doc.bytes);
  });
  app.post('/app/books/papers/:id/read', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply.callNotFound();
    const back = entryDestination(req,`/app/books/spending/${id}`);
    if (!deps.documentReader || !deps.documents) return flashTo(reply, back, 'books.flash.paperNotRead', { why: t(localeOf(req), 'books.papers.noReader') });
    const allowance = await withTenantTx(deps.db, bid, (tx) => allowanceOf(tx));
    if (allowanceUsed(allowance) || allowance.photoReads >= PHOTO_READS_A_DAY) return flashTo(reply, back, 'books.flash.paperNotRead', { why: t(localeOf(req), 'books.papers.allowance') });
    const doc = await withTenantTx(deps.db, bid, (tx) => deps.documents!.open(tx, id));
    if (!doc || !(PAPER_TYPES as readonly string[]).includes(doc.mediaType)) return reply.callNotFound();
    if (doc.mediaType === 'application/pdf' && !deps.pdfReadable) return flashTo(reply, back, 'books.flash.paperNotRead', { why: t(localeOf(req), 'books.papers.pdfNotRead') });
    const read = await deps.documentReader.read({ base64: doc.bytes.toString('base64'), mediaType: doc.mediaType as PaperType });
    await recordSpendAlone(deps.db, s.businessId, { llmCalls: 1, ...read.usage }, { turn: false, photoReads: 1 });
    const raw = read.cutOff ? null : parseReadingAnswer(read.answer);
    const checked = raw ? checkReading(raw) : null;
    await withTenantTx(deps.db, bid, (tx) => keepReading(tx, bid, id, personOf(s).id, {
      outcome: read.cutOff ? 'cut_off' : checked ? 'read' : 'unreadable', reading: checked?.reading ?? null, problems: checked?.problems ?? [],
      modelId: read.modelId, promptVersion: read.promptVersion }));
    return flashTo(reply, back, checked && checked.problems.length === 0 ? 'books.flash.paperRead' : 'books.flash.paperReadProblems');
  });
  app.post('/app/books/papers/:id/draft', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const back = entryDestination(req,`/app/books/spending/${id}`);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const uuid = (k: string) => (typeof f[k] === 'string' && /^[0-9a-f-]{36}$/i.test(f[k] as string) ? (f[k] as string) : null);
    const out = await withTenantTx(deps.db, bid, async (tx) => {
      const p = await paperOf(tx, bid, id);
      const reading = p?.readings.find((r) => r.id === uuid('reading'));
      if (!reading?.reading) return { kind: 'refused' as const, reason: 'not_draftable' as const, detail: null };
      const lines = reading.reading.lines.map((_, i) => ({ accountId: uuid(`account${i}`), taxCodeId: uuid(`tax${i}`) }));
      const [journal, party, payable] = [uuid('journal'), uuid('party'), uuid('payable')];
      if (!journal || !party || !payable || lines.some((l) => !l.accountId)) return { kind: 'refused' as const, reason: 'choices' as const, detail: null };
      return draftFromReading(tx, bid, reading.id, personOf(s).id, { journalId: journal, partyId: party, payableAccountId: payable,
        lines: lines.map((l) => ({ accountId: l.accountId!, taxCodeId: l.taxCodeId })) });
    });
    if (out.kind === 'drafted') return flashTo(reply, paperDraftHref(req,id,out.id), 'books.flash.paperDrafted');
    const locale = localeOf(req);
    const why = out.reason === 'choices' ? t(locale, 'books.papers.chooseAll') : out.reason === 'not_draftable' ? t(locale, 'books.papers.notDraftable')
      : out.reason === 'already_drafted' ? t(locale, 'books.papers.alreadyDrafted') : out.reason === 'tax_account' ? t(locale, 'books.papers.taxAccount', { n: out.detail ?? '' })
      : entryRefusedWhy(locale, out as EntryRefusal);
    if(f['presentation']==='spending'){
      const got=await withTenantTx(deps.db,bid,async(tx)=>({p:await paperOf(tx,bid,id),c:await paperChoices(tx,bid)}));
      if(!got.p)return reply.callNotFound();
      const selected=got.p.readings.find(r=>r.id===uuid('reading'));
      const paper=selected?{...got.p,readings:[selected,...got.p.readings.filter(r=>r.id!==selected.id)]}:got.p;
      const linked=selected?.entryId?await withTenantTx(deps.db,bid,tx=>loadEntry(tx,bid,selected.entryId!)):null;
      const values:Record<string,string>={};for(const [key,value] of Object.entries(f))if(typeof value==='string')values[key]=value.slice(0,300);
      return reply.code(422).type('text/html; charset=utf-8').send(page(req,{title:paper.name,active:'settings',booksPath:'/app/books/spending',bodyHtml:renderPaper(locale,personOf(s),paper,got.c,{available:Boolean(deps.documentReader),canRead:paper.mediaType!=='application/pdf'||Boolean(deps.pdfReadable)},{...entryContext(req),previewHref:`/app/books/spending/${id}/preview`,entryId:selected?.entryId??null,...(linked?{state:linked.state==='posted'?'posted' as const:linked.state==='draft'?'draft' as const:'set_aside' as const}:{}),values,problems:[why]})}));
    }
    return flashTo(reply, back, 'books.flash.paperNotDrafted', { why });
  });
  /** R2 (0209) — the workspace's FEC file-name pattern; Nomi's default where none is set (no books_settings row yet). */
  const fecPatternOf = async (tx: Tx, bid: BusinessId): Promise<string> =>
    (await sql<{ p: string }>`select fec_filename as p from books_settings where business_id = ${bid}::uuid`.execute(tx)).rows[0]?.p ?? FEC_FILENAME_DEFAULT;
  /** D4 (Avis 24) — the Moroccan FEC: each fiscal year's file, its numbering checked, its accounts against the CGNC. */
  app.get('/app/books/reports/fec', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const { years, gaps, file } = await withTenantTx(deps.db, bid, async (tx) => {
      const ys = (await sql<{ id: string }>`select id::text as id from fiscal_years where business_id = ${bid}::uuid order by starts_on desc`.execute(tx)).rows;
      // E2 (0206) — what the file goes without, said on the page: the ICE, the IF, the RC.
      const id = (await sql<{ ice: string | null; tax: string | null; rc: string | null }>`select legal_ice as ice, legal_if as tax, legal_rc as rc
        from businesses where id = ${bid}::uuid`.execute(tx)).rows[0];
      const gaps = ([['ice', id?.ice], ['taxId', id?.tax], ['rc', id?.rc]] as const).filter(([, v]) => !v).map(([k]) => k);
      const pattern = await fecPatternOf(tx, bid);
      const out: FecYearView[] = [];
      for (const y of ys) {
        const f = await fecData(tx, bid, y.id);
        if (f) out.push({ id: y.id, startsOn: f.year.starts_on, endsOn: f.year.ends_on, state: f.year.state, lines: f.lines.length,
          numbering: numberingProblems(f.numbers), offChart: f.offChart });
      }
      return { years: out, gaps, file: { pattern, ice: id?.ice ?? null, canChange: personOf(s).isOwner } };
    });
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.fec.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderFec(locale, years, gaps, file)}` }));
  });
  /** R2 (0209) — the FEC's file name: Nomi's default, changed by the owner (`business_identifiers`), checked twice. */
  app.post('/app/books/fec/filename', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'business_identifiers', '/app/books/fec#file-name'); if (!s) return reply;
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const raw = (req.body as { pattern?: unknown } | undefined)?.pattern;
    const pattern = typeof raw === 'string' ? raw.trim() : '';
    const tokens = { ice: '{ICE}', date: '{YYYYMMDD}' };
    if (fecFileNameProblem(pattern) !== null) return flashTo(reply, '/app/books/reports/fec#file-name', 'books.flash.fecFilenameRefused', tokens);
    await withTenantTx(deps.db, bid, (tx) => sql`insert into books_settings (business_id, fec_filename) values (${bid}::uuid, ${pattern})
      on conflict (business_id) do update set fec_filename = excluded.fec_filename, updated_at = now()`.execute(tx));
    return flashTo(reply, '/app/books/reports/fec#file-name', 'books.flash.fecFilenameSaved', { name: pattern });
  });
  app.get('/app/books/fec/:file', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const m = /^([0-9a-f-]{36})\.txt$/i.exec((req.params as { file: string }).file);
    if (!m) return reply.callNotFound();
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) return flashTo(reply, '/app/books/reports/fec', 'data.export.flash.tooMany');
    const f = await withTenantTx(deps.db, bid, (tx) => fecData(tx, bid, m[1]!));
    if (!f) return reply.callNotFound();
    return reply.type('text/plain; charset=utf-8')
      // R2 (0209) — Nomi's default name, or the workspace's own: never presented as the DGI's (none is published)
      .header('content-disposition', `attachment; filename="${fecFileName(await withTenantTx(deps.db, bid, (tx) => fecPatternOf(tx, bid)), { ice: f.identity.ice, closesOn: f.year.ends_on })}"`)
      .header('cache-control', 'no-store').send(fecFile(f.lines, f.identity));
  });
  /** D4 (0190) — the books started from the CGNC chart: what is missing added, nothing the owner has changed. */
  app.post('/app/books/chart/cgnc', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const out = await withTenantTx(deps.db, bid, (tx) => applyCgncChart(tx, bid));
    return flashTo(reply, '/app/settings/books/accounts#chart', 'books.flash.chartApplied', { accounts: out.accounts, journals: out.journals });
  });
  /**
   * 0225 (Block 2 PR 1) — THE COUNTRY PAGE: one subject, one Save. Choosing the country loads its pack (the chart, the
   * tax codes, the identifier, the retention the page says); the first financial year and the period length are
   * written once, here, where none exist (`books_start()` is the database's one-time choice); a country change after
   * anything is posted is refused in one sentence, and nothing else is written then. Roles: BOOKS_ROUTES (the owner's).
   */
  const countryPage = async (req: FastifyRequest, reply: FastifyReply, bid: BusinessId, status: number, form: CountryForm | null) => {
    const locale = localeOf(req);
    const v = await withTenantTx(deps.db, bid, async (tx) => ({ view: await countryBooksOf(tx, bid), states: await salesTaxesOf(tx, bid, booksToday()),
      // Tax, the page's second subject (rule 104): the dates the owner confirmed for a connected source's taxes.
      confirmed: await sql<{system:string;code:string;label:string;day:string}>`select d.system,d.code,coalesce((select t.label from tax_codes t where t.business_id=d.business_id and t.code=d.code order by valid_from desc limit 1),d.code) as label,d.valid_from::text as day from tax_start_dates d where d.business_id=${bid}::uuid and d.system in ('odoo','xero') order by d.system,d.code`.execute(tx).then(r=>r.rows) }));
    const forms=(['odoo','xero'] as const).map(system=>{const rows=v.confirmed.filter(r=>r.system===system);return rows.length?taxStartForm(locale,system,rows,Object.fromEntries(rows.map(r=>[r.code,r.day])),'tax-start-'+system):'';}).join('');
    return reply.code(status).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.country.title'), active: 'settings', booksPath: '/app/settings/books/country',
      bodyHtml: flashBanner(takeFlash(req, reply)) + renderBooksCountry(locale, v.view, form, v.states, booksToday(), (await loadCurrencyChoice(deps.db, bid))?.fixed ?? false) + renderTaxSection(locale, forms) }));
  };
  app.get('/app/settings/books/country', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    return countryPage(req, reply, bid, 200, null);
  });
  app.post('/app/books/country', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req); const by = personOf(s).id;
    const country = str('country').toUpperCase();
    // a country the packs do not cover: nothing to load, nothing written
    if (!isBooksCountry(country)) return flashTo(reply, '/app/settings/books/country', 'books.flash.countryNotYet');
    const pack = COUNTRY_PACKS[country];
    const form: CountryForm = { values: { country, period: str('period'), year_start: str('year_start'), company_number: str('company_number'), ein: str('ein'), vat_number: str('vat_number'), tax_basis: str('tax_basis') }, errors: {} };
    // the pack's identifier, checked before anything is written; a refusal is said under its field
    let ident: { readonly field: 'company_number' | 'ein'; readonly value: string | null } | null = null;
    let vatIdent: string | null | undefined;
    if (pack.identifier === 'company_number') {
      const r = checkRegistry({ country: 'GB', registry: str('company_number'), siret: '', registro: '', taxNumber: '' });
      if (!r.ok) return countryPage(req, reply, bid, 422, { ...form, errors: { company_number: t(locale, 'books.country.err.companyNumber') } });
      ident = { field: 'company_number', value: r.value.registry };
      // Jury fix I1 (BOOKS-18) — the seller's VAT number, optional, printed on every invoice
      const vatTyped = str('vat_number').trim();
      const vat = vatTyped === '' ? null : vatNumberOf(vatTyped);
      if (vatTyped !== '' && vat === null) return countryPage(req, reply, bid, 422, { ...form, errors: { vat_number: t(locale, 'booksTax.vatNumberBad') } });
      vatIdent = vat;
    } else if (pack.identifier === 'ein') {
      const e = einAsTyped(str('ein'));
      if (e !== '' && !isEin(e)) return countryPage(req, reply, bid, 422, { ...form, errors: { ein: t(locale, 'books.country.err.ein') } });
      ident = { field: 'ein', value: e === '' ? null : e };
    }
    const yearEndOf = (start: string) => { const d = new Date(`${start}T12:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + 1); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
    // one transaction: a refusal anywhere throws, and nothing of it is kept
    class Refused extends Error { constructor(readonly key: MessageKey, readonly params: Record<string, string | number> = {}) { super('refused'); } }
    try {
      const out = await withTenantTx(deps.db, bid, async (tx) => {
        const cur = await countryBooksOf(tx, bid);
        if (await saveBooksCountry(tx, bid, country, by) === 'posted') throw new Refused('books.flash.countryPosted', { country: countryName(locale, cur.country) ?? cur.country ?? '' });
        let year = cur.firstYear;
        if (!year) {
          const start = str('year_start');
          if (!isDayStr(start)) throw new Refused('books.flash.countryRefused', { why: t(locale, 'books.close.refused.bad_year') });
          const end = yearEndOf(start);
          const r = await openYear(tx, bid, start, end);
          if (r.kind === 'refused') throw new Refused('books.flash.countryRefused', { why: closeWhy(locale, r as CloseRefusal) });
          year = { startsOn: start, endsOn: end };
        }
        if (!cur.start) {
          // Jury fix I7 (BOOKS-13): the day the books begin, any day inside the first year (empty: the year's first day).
          const from = str('books_from') || year.startsOn;
          if (!isDayStr(from) || from < year.startsOn || from > year.endsOn) throw new Refused('books.flash.countryRefused', { why: t(locale, 'booksStart.fromBad') });
          const r = await startBooks(tx, bid, from, str('period') === 'quarter' ? 'quarter' : 'month', by);
          if (r.kind === 'refused') throw new Refused('books.flash.countryRefused', { why: closeWhy(locale, r as CloseRefusal) });
        }
        if (ident) await saveCountryIdentifier(tx, bid, ident.field, ident.value, by);
        if (vatIdent !== undefined) await saveCountryIdentifier(tx, bid, 'vat_number', vatIdent, by);
        // Jury fix I1 (BOOKS-4) — when tax is due: Morocco's choice; the page sends it only there
        const basis = str('tax_basis');
        if (country === 'MA' && isTaxBasis(basis)) await saveTaxBasis(tx, bid, basis, by);
        return loadCountryPack(tx, bid, pack, year.startsOn);
      });
      return flashTo(reply, '/app/settings/books/country', 'books.flash.countrySaved',
        { country: countryName(locale, country) ?? country, accounts: out.accounts, journals: out.journals, taxes: out.taxCodes });
    } catch (e) {
      if (e instanceof Refused) return flashTo(reply, '/app/settings/books/country', e.key, e.params);
      throw e;
    }
  });
  /** The United States only: one sales-tax rate per state, a tax code on the sales-tax account from today. */
  app.post('/app/books/country/state-tax', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const str = closeForm(req);
    const state = usStateOf(str('state')); const rate = taxRateOf(str('rate'));
    if (!state || rate === null) return flashTo(reply, '/app/settings/books/country#states', 'books.flash.stateBad');
    const r = await withTenantTx(deps.db, bid, async (tx) => (await countryBooksOf(tx, bid)).country !== 'US' ? 'no_account' as const : addStateTax(tx, bid, state, rate, booksToday()));
    if (r === 'added') return flashTo(reply, '/app/settings/books/country#states', 'books.flash.stateAdded', { state, rate: `${rate}%` });
    return flashTo(reply, '/app/settings/books/country#states', r === 'exists' ? 'books.flash.stateExists' : 'books.flash.stateNoAccount', { state });
  });
  /** Jury fix I1 (BOOKS-3) — a local rate (a county, a city, a district) on the sales-tax account; the United States only. */
  app.post('/app/books/country/local-tax', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const str = closeForm(req);
    const state = usStateOf(str('state')); const rate = taxRateOf(str('rate')); const place = str('place').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!state || rate === null || !place) return flashTo(reply, '/app/settings/books/country#states', 'booksTax.flash.bad');
    const r = await withTenantTx(deps.db, bid, async (tx) => (await countryBooksOf(tx, bid)).country !== 'US' ? 'no_account' as const : addLocalTax(tx, bid, state, place, rate, booksToday()));
    if (r === 'added') return flashTo(reply, '/app/settings/books/country#states', 'booksTax.flash.localAdded', { place, rate: `${rate}%` });
    return flashTo(reply, '/app/settings/books/country#states', r === 'no_account' ? 'books.flash.stateNoAccount' : 'booksTax.flash.bad', { state });
  });
  /** Jury fix I1 (BOOKS-3) — a state or local rate that changes from a day: the old rate keeps every invoice before it. */
  app.post('/app/books/country/tax-rate', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req); const str = closeForm(req);
    const rate = taxRateOf(str('rate')); const from = str('from'); const code = str('code');
    if (rate === null || !isDayStr(from)) return flashTo(reply, '/app/settings/books/country#states', 'booksTax.flash.bad');
    const r = await withTenantTx(deps.db, bid, async (tx) => (await countryBooksOf(tx, bid)).country !== 'US' ? 'unknown' as const : changeSalesTaxRate(tx, bid, code, rate, from));
    if (r === 'changed') return flashTo(reply, '/app/settings/books/country#states', 'booksTax.flash.changed', { date: show.dateYear(locale, new Date(`${from}T12:00:00Z`)) });
    return flashTo(reply, '/app/settings/books/country#states', r === 'too_early' ? 'booksTax.flash.tooEarly' : r === 'used' ? 'booksTax.flash.used' : 'booksTax.flash.bad');
  });
  /** Which accounts hold money: the owner's ticks on the accounts page (the chart's marker; the code's rule still applies). */
  app.post('/app/books/accounts/money', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const ids = Object.keys((req.body ?? {}) as Record<string, unknown>).flatMap((k) => { const m = /^money_([0-9a-f-]{36})$/i.exec(k); return m ? [m[1]!] : []; });
    await withTenantTx(deps.db, bid, (tx) => setMoneyAccounts(tx, bid, ids));
    return flashTo(reply, '/app/settings/books/accounts#money', 'books.flash.moneySaved');
  });
  /**
   * Rule 104 — the same ticks, one row at a time: "Add a bank or till" ticks one more account, a row's Remove unticks
   * it. Each reads the ticks as they stand and saves the whole set through `setMoneyAccounts`, as the form above does.
   */
  app.post('/app/books/accounts/money/add', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const sent = ((req.body ?? {}) as Record<string, unknown>)['account'];
    const typed = typeof sent === 'string' ? sent.trim() : '';
    const money = await withTenantTx(deps.db, bid, (tx) => moneyAccountChoices(tx, bid));
    const hit = picked(moneyCandidates(money).map(accountOption), typed);
    if (!hit) return accountsPage(req, reply, bid, 422, { values: { account: typed }, errors: { account: t(localeOf(req), 'setBooks.acc.moneyUnknown') } });
    await withTenantTx(deps.db, bid, (tx) => setMoneyAccounts(tx, bid, [...money.filter((a) => a.marked).map((a) => a.id), hit.value]));
    return flashTo(reply, '/app/settings/books/accounts#money', 'books.flash.moneySaved');
  });
  app.post('/app/books/accounts/money/remove', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const gone = ((req.body ?? {}) as Record<string, unknown>)['account'];
    const money = await withTenantTx(deps.db, bid, (tx) => moneyAccountChoices(tx, bid));
    await withTenantTx(deps.db, bid, (tx) => setMoneyAccounts(tx, bid, money.filter((a) => a.marked && a.id !== gone).map((a) => a.id)));
    return flashTo(reply, '/app/settings/books/accounts#money', 'books.flash.moneySaved');
  });
  /** D1 — the trial balance for a period; this fiscal year so far unless another is asked. */
  // D7 — the owner's custom fields: seen by the books' readers; added, retired and used again by the owner.
  app.get('/app/settings/books/fields', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const rows = await withTenantTx(deps.db, bid, (tx) => listFields(tx, bid));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.fields.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderFields(locale, personOf(s), rows)}` }));
  });
  app.post('/app/books/fields', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).trim() : '');
    const kind = str('kind') as 'text' | 'number' | 'date' | 'choice';
    const choices = str('choices').split(/\r?\n/).map((x) => x.trim()).filter((x) => x !== '');
    const out = await withTenantTx(deps.db, bid, (tx) => addField(tx, bid, {
      appliesTo: str('appliesTo') as 'entry' | 'line' | 'party', key: str('key'), label: str('label').slice(0, 200), kind,
      choices: kind === 'choice' ? choices : null, required: str('required') === '1' }));
    if (out.kind === 'refused') {
      return flashTo(reply, '/app/settings/books/fields#new-field', 'books.flash.fieldRefused', {
        why: t(locale, out.reason === 'taken' ? 'books.fields.taken' : out.reason === 'required_not_party' ? 'books.problem.required_not_party' : 'books.problem.bad_field') });
    }
    return flashTo(reply, '/app/settings/books/fields', 'books.flash.fieldAdded');
  });
  for (const [path, inUse] of [['retire', false], ['use', true]] as const) {
    app.post(`/app/books/fields/:id/${path}`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const bid = bidOf(s); if (!bid) return reply.callNotFound();
      const done = await withTenantTx(deps.db, bid, (tx) => setFieldInUse(tx, bid, (req.params as { id: string }).id, inUse));
      if (!done) return reply.callNotFound();
      return flashTo(reply, '/app/settings/books/fields', inUse ? 'books.flash.fieldInUse' : 'books.flash.fieldRetired');
    });
  }
  app.get('/app/books/advanced/trial-balance', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const q = req.query as { from?: unknown; to?: unknown };
    const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
      && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
    const asked = q.from !== undefined || q.to !== undefined;
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      const fallback = await defaultPeriod(tx, bid, booksToday());
      const ok = isDay(q.from) && isDay(q.to) && q.from <= q.to;
      const period = ok ? { from: q.from as string, to: q.to as string } : fallback;
      return { period, problem: asked && !ok, tb: await trialBalanceOf(tx, bid, period),
        currency: (await sql<{ c: string }>`select books_currency(${bid}::uuid) as c`.execute(tx)).rows[0]!.c };
    });
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.trial.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderTrialBalance(locale, got.period, got.tb, got.currency, new Date(), got.problem)}` }));
  });
  app.get('/app/books/bank', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const locale = localeOf(req);
    const query=req.query as {account?:unknown;line?:unknown;view?:unknown};
    if(query.view==='unmatched'){
      const scope=booksScopeOf(req);const rows=await withTenantTx(deps.db,bid,tx=>readOverviewBankLines(tx,bid,{page:overviewPageOf(req)}));
      return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'booksArea.unmatched'),active:'settings',bodyHtml:renderBooksUnmatched(locale,scope,rows)}));
    }
    const lineId=typeof query.line==='string'&&/^[0-9a-f-]{36}$/i.test(query.line)?query.line:undefined;
    if(query.line!==undefined&&!lineId)return reply.callNotFound();
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      // Block 1 #2 (2026-11-06; the half of PR 427 left for later) — only the chart's bank and cash accounts are offered,
      // and none is opened for her: a statement read against a fixed asset was the mistake PR 427 fixed on the invoice.
      const accounts = await paymentAccounts(tx, bid);
      const historical=typeof query.account==='string'&&!accounts.some(a=>a.id===query.account)?(await sql<{id:string;code:string;name:string}>`select a.id::text as id,a.code,a.name from accounts a where a.business_id=${bid}::uuid and a.id::text=${query.account} and a.kind='asset' and not a.is_active and exists(select 1 from statement_lines l where l.business_id=a.business_id and l.account_id=a.id)`.execute(tx)).rows:[];
      const choices=[...accounts,...historical];
      const accountId = query.account===undefined?null:bankAccountOf(query.account,choices);
      const bookCurrency=(await sql<{c:string}>`select books_currency(${bid}::uuid) as c`.execute(tx)).rows[0]!.c;
      return { accounts:choices, accountId, historical:historical.length>0, bookCurrency, open: accountId ? await openLines(tx, bid, accountId, lineId) : [], matched: accountId ? await matchedLines(tx, bid, accountId) : [] };
    });
    if((query.account!==undefined&&!got.accountId)||(lineId&&!got.open.length))return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.bank.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${got.historical?`<p>${esc(t(locale,'booksArea.inactiveBank'))}</p>`:''}${renderBank(locale, got.historical?{...personOf(s),isOwner:false}:personOf(s), got)}` }));
  });
  app.post('/app/books/bank/import', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const accounts = await withTenantTx(deps.db, bid, (tx) => bankAccounts(tx, bid));
    const accountId = bankAccountOf((req.query as { account?: string }).account, accounts);
    const to = `/app/books/bank${accountId ? `?account=${accountId}` : ''}`;
    if (!accountId) return flashTo(reply, to, 'books.flash.statementUnreadable');
    let text = '';
    try { const file = await req.file(); text = file ? (await file.toBuffer()).toString('utf8') : ''; } catch { text = ''; }
    const { book, layout } = await withTenantTx(deps.db, bid, async (tx) => ({ book: (await entryChoices(tx, bid)).bookCurrency, layout: await statementLayoutFor(tx, bid, accountId) }));
    text = text.slice(0, 5_000_000);
    const locale = localeOf(req);
    const problemOf = (r: StatementRead) => (r.kind === 'read' && r.problems.length > 0
      ? t(locale, 'books.flash.statementProblems', { n: r.problems.length, line: r.problems[0]!.line, why: t(locale, `books.bank.problem.${r.problems[0]!.reason}` as MessageKey) }) : null);
    // 0216 (d) — a CSV: with the columns kept for this account when it is laid out as they say; else the Nomi layout;
    // else (or when a line cannot be read) the columns page, where the owner says which column is what.
    const format = statementFormatOf(text);
    const delimited = format === null && csvRows(text).rows.filter((r) => r.length >= 2).length >= 2;
    let read: StatementRead;
    if (format === 'csv' || delimited) {
      const kept = layout ? readCsvWithLayout(text, layout, book) : null;
      const nomi = kept === null || kept.kind === 'differs' ? readStatement(text, book) : null;
      const usable = (r: StatementRead | { kind: 'differs' } | null): r is StatementRead => r !== null && r.kind === 'read' && r.problems.length === 0;
      if (usable(kept)) read = kept;
      else if (usable(nomi)) read = nomi;
      else {
        const { sep, rows } = csvRows(text);
        const accountName = accounts.find((a) => a.id === accountId)!;
        const why = kept?.kind === 'differs' ? t(locale, 'books.bank.columns.differs') : kept ? problemOf(kept) : nomi ? problemOf(nomi) : null;
        return reply.code(200).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'books.bank.columns.title'), active: 'settings',
          bodyHtml: renderStatementColumns(locale, { accountId, account: `${accountName.code} · ${accountName.name}`, book, preview: rows.slice(0, 12),
            guess: layout && kept?.kind !== 'differs' ? { ...layout, headerRow: Math.max(0, rows.findIndex((r) => layout.header.every((h, i) => h === '' || headerKey(r[i] ?? '') === h))) } : guessLayout(rows, sep),
            problems: why ? [why] : [] }) }));
      }
    } else {
      read = readStatement(text, book);
    }
    if (read.kind === 'unreadable') return flashTo(reply, to, 'books.flash.statementUnreadable');
    if (read.problems.length > 0) {
      const p = read.problems[0]!;
      return flashTo(reply, to, 'books.flash.statementProblems', { n: read.problems.length, line: p.line, why: t(locale, `books.bank.problem.${p.reason}` as MessageKey) });
    }
    const out = await withTenantTx(deps.db, bid, (tx) => importStatement(tx, bid, personOf(s).id, accountId, read.format, text, read.lines));
    return flashTo(reply, to, 'books.flash.statementRead', { added: out.added, refused: out.refused });
  });
  /** 0216 (d) — the columns of a bank's CSV, said once and kept on its account; then the file is given again. */
  app.post('/app/books/bank/columns', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const accounts = await withTenantTx(deps.db, bid, (tx) => bankAccounts(tx, bid));
    const accountId = bankAccountOf((req.query as { account?: string }).account, accounts);
    if (!accountId) return reply.callNotFound();
    const to = `/app/books/bank?account=${accountId}`;
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
    const col = (k: string) => (/^\d{1,2}$/.test(str(k)) ? Number(str(k)) : null);
    let preview: string[][] = [];
    try { const p = JSON.parse(str('preview')) as unknown; if (Array.isArray(p)) preview = p.filter(Array.isArray).map((r) => (r as unknown[]).map((c) => (typeof c === 'string' ? c : ''))); } catch { preview = []; }
    const headerRow = col('headerRow') ?? 0;
    const header = (preview[headerRow] ?? []).map(headerKey);
    const out = col('out'); const inn = col('in'); const single = col('amount');
    const layout = layoutOf({
      v: 1, sep: str('sep') === 'tab' ? '\t' : str('sep'), header, date: col('date'), dateFormat: (DATE_FORMATS as readonly string[]).includes(str('dateFormat')) ? str('dateFormat') as DateFormat : null,
      amount: str('shape') === 'split' ? { out, in: inn } : { single }, decimal: str('decimal'),
      currency: col('currency'), description: col('description'), reference: col('reference'),
    } satisfies Record<keyof CsvLayout, unknown>);
    // a column chosen twice is not a layout: the day is not also the amount
    const used = layout ? [layout.date, ...('single' in layout.amount ? [layout.amount.single] : [layout.amount.out, layout.amount.in]), layout.currency, layout.description, layout.reference].filter((c) => c !== null) : [];
    if (!layout || new Set(used).size !== used.length) return flashTo(reply, to, 'books.flash.columnsRefused');
    const ok = await withTenantTx(deps.db, bid, (tx) => keepStatementLayout(tx, bid, accountId, layout));
    return flashTo(reply, to, ok ? 'books.flash.columnsSaved' : 'books.flash.columnsRefused');
  });
  app.post('/app/books/bank/match', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
    const to = `/app/books/bank?account=${encodeURIComponent(str('account'))}`;
    if (!/^[0-9a-f-]{36}$/i.test(str('line')) || !/^[0-9a-f-]{36}$/i.test(str('journalLine'))) return flashTo(reply, to, 'books.flash.matchRefused');
    const ok = await withTenantTx(deps.db, bid, (tx) => matchLine(tx, bid, personOf(s).id, str('line'), str('journalLine')));
    return flashTo(reply, to, ok ? 'books.flash.matched' : 'books.flash.matchRefused');
  });
  app.post('/app/books/bank/unmatch', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const f = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
    const ok = await withTenantTx(deps.db, bid, (tx) => unmatch(tx, bid, personOf(s).id, str('match')));
    return flashTo(reply, `/app/books/bank?account=${encodeURIComponent(str('account'))}`, ok ? 'books.flash.unmatched' : 'books.flash.matchRefused');
  });
  /**
   * Jury fix I2 (0267, rule 142) — A BOOKS CUSTOMER OR SUPPLIER, read from its form once (new and changed alike): the
   * name, the e-mail its invoices go to, the language they are written in, the address, the identifiers (the books'
   * country's by name, every other under "Customer abroad"), whether a US customer is tax-exempt, the custom fields.
   * The customer's country is the books' own unless another is chosen. A refusal is said in words, never a code.
   */
  type PartyRead = { ok: true; edit: import('../../db/booksParties.js').PartyEdit; custom: Record<string, unknown>; code: string } | { ok: false; why: string; values: Record<string, string> };
  async function readPartyForm(req: FastifyRequest, bid: BusinessId): Promise<PartyRead> {
    const locale = localeOf(req);
    const f = (req.body ?? {}) as Record<string, unknown>;
    const values: Record<string, string> = {};
    for (const [key, v] of Object.entries(f)) if (typeof v === 'string') values[key] = v.trim();
    const str = (key: string) => values[key] ?? '';
    const books = await withTenantTx(deps.db, bid, async (tx) => (await sql<{ c: string | null }>`select country as c from businesses where id = ${bid}::uuid`.execute(tx)).rows[0]?.c ?? null);
    const country = (str('country').toUpperCase() || books || '');
    const [name, ice, taxNumber, address, email, language, code] = [str('name').replace(/\s+/g, ' ').slice(0, 200), iceAsTyped(str('ice')), str('taxNumber'), str('address'),
      str('email'), str('language').toLowerCase(), str('code')];
    const bad = (key: MessageKey, vars?: Record<string, string>): PartyRead => ({ ok: false, why: t(locale, key, vars), values });
    if (!name) return bad('booksParty.problem.name');
    if (email && (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) return bad('booksParty.problem.email');
    if (country && !/^[A-Z]{2}$/.test(country)) return bad('books.flash.partyRefused');
    if (language && !/^[a-z]{2}$/.test(language)) return bad('books.flash.partyRefused');
    if (code && !/^[0-9A-Za-z][0-9A-Za-z.\-]{0,19}$/.test(code)) return bad('books.flash.partyRefused');
    if (ice && (!isIce(ice) || country !== ICE_COUNTRY)) return bad('booksParty.problem.ice');
    if (taxNumber.length > 40 || address.length > 400) return bad('books.flash.partyRefused');
    // R3 (0210) — the company registry number, country by country: hard rules refused, a doubtful check asked again
    const reg = checkRegistry({ country: country || null, registry: str('registry'), siret: str('siret'), registro: str('registro'), taxNumber });
    if (!reg.ok) return bad('books.flash.partyRegistryRefused', { why: reg.errors.map((e) => t(locale, `books.registry.problem.${e}` as MessageKey)).join(' ') });
    if (reg.warnings.length > 0 && str('registryConfirmed') !== '1') return bad('books.flash.partyRegistryCheck', { why: reg.warnings.map((w) => t(locale, `books.registry.check.${w}` as MessageKey)).join(' ') });
    // D7 — the party's custom values, every required one there (the database checks the same).
    const form = Object.fromEntries(Object.entries(values).filter(([key]) => key.startsWith('cf_')).map(([key, v]) => [key, v.slice(0, 600)]));
    const custom = customFromForm((await withTenantTx(deps.db, bid, (tx) => fieldsOf(tx, bid))).filter((x) => !x.retired), 'party', form, 'cf_party_');
    const wrong = custom.wrong[0];
    if (wrong) return bad('books.flash.partyFieldRefused', { why: t(locale, wrong.why === 'required_field' ? 'books.fields.problem.required' : 'books.fields.problem.value', { label: wrong.label }) });
    return { ok: true, code, custom: custom.values, edit: { name, email: email || null, country: country || null, language: language || null, address: address || null,
      ice: ice || null, taxNumber: taxNumber || null, registry: reg.value.registry, siret: reg.value.siret, registro: reg.value.registro,
      // Jury fix I1 (0266): a US customer who resells is tax-exempt, and their invoices carry no sales tax
      taxExempt: str('taxExempt') === '1' } };
  }
  const booksCountryOf = (bid: BusinessId) => withTenantTx(deps.db, bid, async (tx) => (await sql<{ c: string | null }>`select country as c from businesses where id = ${bid}::uuid`.execute(tx)).rows[0]?.c ?? null);
  /** C2 — a customer, added to the books (I2: from the invoice form, or from the customers list). */
  app.post('/app/books/parties', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const fromList = String((req.body as { return?: unknown } | undefined)?.return ?? '') === 'customers';
    const r = await readPartyForm(req, bid);
    if (!r.ok) {
      if (fromList) return partyNewPage(req, reply, bid, r.values, [r.why], 422);
      return flashTo(reply, '/app/books/invoices/new#customer', 'booksParty.flash.refused', { why: r.why });
    }
    const e = r.edit;
    let made: string | null = null;
    try {
      made = await withTenantTx(deps.db, bid, async (tx) => (await sql<{ id: string }>`insert into parties (business_id, code, name, kind, country, ice, tax_number, address, custom,
          registry_number, siret, registro_mercantil, tax_exempt, email, language)
        values (${bid}::uuid, ${r.code || await nextPartyCode(tx, bid, 'customer')}, ${e.name}, 'customer', ${e.country}, ${e.ice}, ${e.taxNumber}, ${e.address}, ${JSON.stringify(r.custom)}::jsonb,
                ${e.registry}, ${e.siret}, ${e.registro}, ${e.taxExempt}, ${e.email}, ${e.language}) returning id::text as id`.execute(tx)).rows[0]!.id);
    } catch { made = null; }
    if (!made) return fromList ? partyNewPage(req, reply, bid, r.ok ? {} : {}, [t(localeOf(req), 'books.flash.partyRefused')], 422)
      : flashTo(reply, '/app/books/invoices/new#customer', 'books.flash.partyRefused');
    return fromList ? flashTo(reply, `/app/books/customers/${made}`, 'books.flash.partyAdded') : flashTo(reply, '/app/books/invoices/new', 'books.flash.partyAdded');
  });
  /** I2 — a books customer started from a Sales customer: their name, e-mail, country and language copied, linked. */
  app.post('/app/books/parties/from-customer', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const client = String((req.body as { client?: unknown } | undefined)?.client ?? '');
    const id = await withTenantTx(deps.db, bid, (tx) => partyForClient(tx, bid, client));
    if (!id) return flashTo(reply, '/app/books/customers/new', 'booksParty.flash.fromSalesRefused');
    return flashTo(reply, `/app/books/customers/${id}`, 'booksParty.flash.fromSales');
  });
  /** I2 — the lists: customers, and suppliers (with the "other" parties an older chart made). */
  for (const kind of ['customer', 'supplier'] as const) {
    app.get(kind === 'customer' ? '/app/books/customers' : '/app/books/suppliers', async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const bid = bidOf(s); if (!bid) return reply.callNotFound();
      const locale = localeOf(req);
      const q = (req.query ?? {}) as Record<string, string | undefined>;
      const o = { q: (q['q'] ?? '').trim().slice(0, 200), archived: q['archived'] === '1' };
      const rows = await withTenantTx(deps.db, bid, (tx) => partiesList(tx, bid, kind, o.q, o.archived));
      return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, kind === 'customer' ? 'booksParty.customers' : 'booksParty.suppliers'), active: 'books',
        bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderPartyList(locale, personOf(s), kind, rows, o)}` }));
    });
  }
  const partyNewPage = async (req: FastifyRequest, reply: FastifyReply, bid: BusinessId, values: Record<string, string>, problems: readonly string[], code = 200) => {
    const locale = localeOf(req);
    const q = String(((req.query ?? {}) as Record<string, unknown>)['q'] ?? '').trim().slice(0, 200);
    const got = await withTenantTx(deps.db, bid, async (tx) => ({ rows: await salesCustomersFor(tx, bid, q), fields: (await fieldsOf(tx, bid)).filter((x) => !x.retired) }));
    return reply.code(code).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'booksParty.add'), active: 'books',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderNewParty(locale, await booksCountryOf(bid), values, problems, { q, rows: got.rows }, customInputs(locale, got.fields, 'party', PARTY_CUSTOM, values))}` }));
  };
  app.get('/app/books/customers/new', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    return partyNewPage(req, reply, bid, {}, []);
  });
  const partyPage = async (req: FastifyRequest, reply: FastifyReply, kind: 'customer' | 'supplier', values: Record<string, string> | null, problems: readonly string[], code = 200) => {
    const s = sessionOf(req)!; const bid = bidOf(s)!; const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const got = await withTenantTx(deps.db, bid, async (tx) => {
      const p = await loadParty(tx, bid, id);
      if (!p) return null;
      const others = (await partiesList(tx, bid, kind)).filter((o) => o.id !== p.id).map((o) => ({ id: o.id, name: o.name, code: o.code }));
      return { p, others, fields: (await fieldsOf(tx, bid)).filter((x) => !x.retired),
        custom: (await sql<{ c: Record<string, unknown> }>`select custom as c from parties where id = ${p.id}::uuid`.execute(tx)).rows[0]?.c ?? {} };
    });
    if (!got || (kind === 'customer') !== (got.p.kind === 'customer')) return reply.callNotFound();
    const shown = values ?? { ...partyValues(got.p), ...Object.fromEntries(Object.entries(got.custom).map(([key, v]) => [`${PARTY_CUSTOM}${key}`, String(v ?? '')])) };
    return reply.code(code).type('text/html; charset=utf-8').send(page(req, { title: got.p.name, active: 'books',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderParty(locale, personOf(s), await booksCountryOf(bid), got.p, shown, problems, got.others, customInputs(locale, got.fields, 'party', PARTY_CUSTOM, shown))}` }));
  };
  for (const kind of ['customer', 'supplier'] as const) {
    app.get(`${kind === 'customer' ? '/app/books/customers' : '/app/books/suppliers'}/:id`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      if (!bidOf(s)) return reply.callNotFound();
      return partyPage(req, reply, kind, null, []);
    });
  }
  const partyKindOf = (bid: BusinessId, id: string) => withTenantTx(deps.db, bid, async (tx) => (await loadParty(tx, bid, id))?.kind ?? null);
  const partyHref = (kind: string, id: string) => `${kind === 'customer' ? '/app/books/customers' : '/app/books/suppliers'}/${id}`;
  app.post('/app/books/parties/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const kind = await partyKindOf(bid, id);
    if (!kind) return reply.callNotFound();
    const asKind = kind === 'customer' ? 'customer' as const : 'supplier' as const;
    const r = await readPartyForm(req, bid);
    if (!r.ok) return partyPage(req, reply, asKind, r.values, [r.why], 422);
    const ok = await withTenantTx(deps.db, bid, async (tx) => {
      const saved = await saveParty(tx, bid, id, r.edit);
      if (saved) await sql`update parties set custom = ${JSON.stringify(r.custom)}::jsonb where business_id = ${bid}::uuid and id = ${id}::uuid`.execute(tx);
      return saved;
    }).catch(() => false);
    if (!ok) return partyPage(req, reply, asKind, null, [t(localeOf(req), 'books.flash.partyRefused')], 422);
    return flashTo(reply, partyHref(kind, id), 'booksParty.flash.saved');
  });
  for (const act of ['archive', 'restore'] as const) {
    app.post(`/app/books/parties/:id/${act}`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const bid = bidOf(s); if (!bid) return reply.callNotFound();
      const id = (req.params as { id: string }).id;
      const kind = await partyKindOf(bid, id);
      if (!kind) return reply.callNotFound();
      const ok = await withTenantTx(deps.db, bid, (tx) => setPartyActive(tx, bid, id, act === 'restore'));
      return flashTo(reply, partyHref(kind, id), ok ? (act === 'archive' ? 'booksParty.flash.archived' : 'booksParty.flash.restored') : 'booksParty.flash.notChanged');
    });
  }
  app.post('/app/books/parties/:id/merge', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = bidOf(s); if (!bid) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const kind = await partyKindOf(bid, id);
    if (!kind) return reply.callNotFound();
    const into = String((req.body as { into?: unknown } | undefined)?.into ?? '');
    const out = await withTenantTx(deps.db, bid, (tx) => mergeParties(tx, bid, id, into));
    if (out !== 'merged') return flashTo(reply, partyHref(kind, id), 'booksParty.flash.notMerged');
    return flashTo(reply, partyHref(kind, into), 'booksParty.flash.merged');
  });
  app.post('/app/books/odoo/disconnect', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.sheetsNotOffered');
    await withTenantTx(deps.db, bid.value, (tx) => disconnectSystem(tx, bid.value, 'odoo', personOf(s).id));
    return flashTo(reply, '/app/settings/books/connections#odoo', 'books.flash.odooDisconnected');
  });
  app.post('/app/books/sheets/disconnect', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsNotOffered');
    const conn = await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'sheets'));
    // 0213 — not confirmed by Google (or Sheets not offered here any more), the grant is a stale one: said, tried again
    const gaveBack = !conn?.grant ? undefined : deps.sheetsClient
      ? await booksConnector('sheets', { bookCurrency: 'MAD', sheets: sheetsDeps() })!.revoke(conn.grant) : 'not_given_back' as const;
    await withTenantTx(deps.db, bid.value, (tx) => disconnectSystem(tx, bid.value, 'sheets', personOf(s).id, gaveBack));
    if (gaveBack === 'not_given_back') return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.disconnectedStale', { system: 'Google Sheets' });
    return flashTo(reply, '/app/settings/books/connections#sheets', 'books.flash.sheetsDisconnected');
  });
  /**
   * D8 — THE SHOP'S OWN XERO. Connecting goes to Xero's own consent page, where the owner signs in and chooses the
   * organisation; back here the code is exchanged, the ONE organisation chosen is found, and the grant sealed. Reading
   * in, sending posted entries and disconnecting as for Odoo; every Xero call rotates the grant first
   * (src/books/connectors/xero.ts).
   */
  /**
   * 0212 — CONNECTING AGAIN, and a STALE GRANT tried again (src/books/staleGrants.ts). "Connect again" is a POST: it
   * gives the grant held back first, then goes to the consent page — never the GET that starts it, which any link
   * could open. Not confirmed, it goes on all the same (the owner is never locked out) and the callback says so.
   */
  const grantDeps = () => ({ db: deps.db, credentialKey: deps.credentialKey!, ...(xeroReady() ? { xero: xeroDeps() } : {}), ...(qboReady() ? { quickbooks: qboDeps() } : {}),
    ...(sheetsReady() ? { sheets: sheetsDeps() } : {}) });
  const GRANT_SYSTEM = { xero: { name: 'Xero', notOffered: 'books.flash.xeroNotOffered' }, quickbooks: { name: 'QuickBooks', notOffered: 'books.flash.quickbooksNotOffered' },
    sheets: { name: 'Google Sheets', notOffered: 'books.flash.sheetsNotOffered' } } as const;
  function ledgerAgain(system: 'xero' | 'quickbooks' | 'sheets', ready: () => boolean): void {
    const { notOffered, name } = GRANT_SYSTEM[system];
    app.post(`/app/books/${system}/again`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      if (!ready()) return flashTo(reply, `/app/settings/books/connections#${system}`, notOffered);
      await giveBackFirst(grantDeps(), s.businessId, system, personOf(s).id);
      return reply.redirect(`/app/books/${system}/start`);
    });
    app.post(`/app/books/${system}/stale`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      if (!ready()) return flashTo(reply, `/app/settings/books/connections#${system}`, notOffered);
      const r = await retryStaleGrants(grantDeps(), s.businessId, personOf(s).id, system);
      if (r.endedLive.length > 0) return flashTo(reply, `/app/settings/books/connections#${system}`, 'books.flash.staleEndedConnectAgain', { system: name });
      return flashTo(reply, `/app/settings/books/connections#${system}`, r.left > 0 ? 'books.flash.staleNotYet' : 'books.flash.staleEnded', { system: name });
    });
  }
  const XERO_COOKIE = 'yf_xero_oauth';
  const xeroRedirect = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/books/xero/callback`;
  function xeroReady(): boolean { return Boolean(deps.xeroClient && deps.publicBaseUrl && deps.credentialKey); }
  const xeroDeps = () => ({ client: deps.xeroClient!, fetch: deps.oauthFetch ?? (fetch as unknown as OAuthFetch) });
  app.get('/app/books/xero/start', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!xeroReady()) return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotOffered');
    const nonce = randomBytes(24).toString('base64url');
    // The signed state (provider and verifier unused: Xero's web flow has a client secret, and no PKCE).
    writeCookie(reply, XERO_COOKIE, mintOAuthState(deps.sessionSecret, { provider: 'google', verifier: '', nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/books/xero', maxAgeSec: 600 });
    return reply.redirect(xeroAuthorizeUrl(deps.xeroClient!, { redirectUri: xeroRedirect(), state: nonce }));
  });
  app.get('/app/books/xero/callback', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[XERO_COOKIE];
    writeCookie(reply, XERO_COOKIE, '', { path: '/app/books/xero', maxAgeSec: 0 });   // used once, whatever happens
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    const bid = parseBusinessId(s.businessId);
    if (!xeroReady() || !bid.ok || !state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)
        || q.error || typeof q.code !== 'string' || !q.code) {
      return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotConnected', { why: '' });
    }
    const connected = await xeroConnector(xeroDeps(), await bookCurrencyOf(bid.value)).connect({ code: q.code.slice(0, 2048), redirectUri: xeroRedirect() });
    if (connected.kind === 'refused') return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotConnected', { why: xeroWhy(locale, connected.reason) });
    const saved = await withTenantTx(deps.db, bid.value, (tx) => saveConnection(tx, deps.credentialKey!, {
      businessId: bid.value, system: 'xero', secret: connected.grant!.secret, by: personOf(s).id,
      settings: { tenantId: connected.source.tenantId, tenantName: connected.source.tenantName ?? '' },
    }));
    // 0212 — an old grant this replaced that Xero had not confirmed given back: said, and tried again every hour
    if (saved.stale) return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.connectedStale', { system: 'Xero', org: connected.source.tenantName ?? '' });
    return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroConnected', { org: connected.source.tenantName ?? '' });
  });
  app.post('/app/books/xero/read', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!xeroReady()) return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotOffered');
    return answerRead(req, reply, 'xero', await readConnectedSystem(readDeps(), s.businessId, 'xero', personOf(s).id));
  });
  app.post('/app/books/xero/write', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!xeroReady()) return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotOffered');
    return answerWrite(req, reply, 'xero', await writeBackXero(readDeps(), s.businessId, personOf(s).id));
  });
  app.post('/app/books/xero/disconnect', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroNotOffered');
    const conn = await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'xero'));
    // Revoking the refresh token removes Nomi's connection in Xero too. 0212 — not confirmed (or Xero not offered here
    // any more, so nothing could ask), the grant is a stale one: said, and tried again every hour.
    const gaveBack = !conn?.grant ? undefined : xeroReady() ? await xeroConnector(xeroDeps(), 'MAD').revoke(conn.grant) : 'not_given_back' as const;
    await withTenantTx(deps.db, bid.value, (tx) => disconnectSystem(tx, bid.value, 'xero', personOf(s).id, gaveBack));
    if (gaveBack === 'not_given_back') return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.disconnectedStale', { system: 'Xero' });
    return flashTo(reply, '/app/settings/books/connections#xero', 'books.flash.xeroDisconnected');
  });
  ledgerAgain('xero', xeroReady);
  ledgerAgain('sheets', sheetsReady);   // 0213 — after GRANT_SYSTEM above
  /**
   * D9 — THE SHOP'S OWN QUICKBOOKS ONLINE. Connecting goes to Intuit's own page; back here come the code and the
   * company's realmId, the code is exchanged, the company checked, the grant sealed. Reading in, sending posted entries
   * and disconnecting as for Xero; the refresh token Intuit returns is kept first (src/books/connectors/quickbooks.ts).
   */
  const QBO_COOKIE = 'yf_qbo_oauth';
  const qboRedirect = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/books/quickbooks/callback`;
  function qboReady(): boolean { return Boolean(deps.qboClient && deps.publicBaseUrl && deps.credentialKey); }
  // R4 (items 5, 6) — each call to Intuit is logged with what it was, its status, Intuit's error code and its
  // intuit_tid: never a payload, a token, the realm or QuickBooks' data (src/books/connectors/quickbooks.ts, QboCall).
  const qboDeps = () => ({ client: deps.qboClient!, fetch: deps.oauthFetch ?? (fetch as unknown as OAuthFetch),
    log: (c: QboCall) => (c.status !== null && c.status < 300 && c.error === null ? app.log.debug({ intuit: c }, 'quickbooks call') : app.log.warn({ intuit: c }, 'quickbooks call')) });
  app.get('/app/books/quickbooks/start', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!qboReady()) return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotOffered');
    const nonce = randomBytes(24).toString('base64url');
    // The signed state (provider and verifier unused: Intuit's web flow has a client secret, and no PKCE).
    writeCookie(reply, QBO_COOKIE, mintOAuthState(deps.sessionSecret, { provider: 'google', verifier: '', nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/books/quickbooks', maxAgeSec: 600 });
    const to = await qboAuthorizeUrl(qboDeps(), { redirectUri: qboRedirect(), state: nonce });
    if (typeof to !== 'string') return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotConnected', { why: ledgerWhy(localeOf(req), 'quickbooks', to.reason) });
    return reply.redirect(to);
  });
  app.get('/app/books/quickbooks/callback', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; realmId?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[QBO_COOKIE];
    writeCookie(reply, QBO_COOKIE, '', { path: '/app/books/quickbooks', maxAgeSec: 0 });   // used once, whatever happens
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    const bid = parseBusinessId(s.businessId);
    if (!qboReady() || !bid.ok || !state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)
        || q.error || typeof q.code !== 'string' || !q.code || typeof q.realmId !== 'string') {
      return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotConnected', { why: '' });
    }
    const connected = await qboConnector(qboDeps(), await bookCurrencyOf(bid.value)).connect({ code: q.code.slice(0, 512), realmId: q.realmId.slice(0, 30), redirectUri: qboRedirect() });
    if (connected.kind === 'refused') return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotConnected', { why: ledgerWhy(locale, 'quickbooks', connected.reason) });
    const saved = await withTenantTx(deps.db, bid.value, (tx) => saveConnection(tx, deps.credentialKey!, {
      businessId: bid.value, system: 'quickbooks', secret: connected.grant!.secret, by: personOf(s).id,
      // R4 (item 1) — the realmId is sealed with the grant; the settings hold only the company's name, for the page.
      settings: { companyName: connected.source.companyName ?? '' },
    }));
    if (saved.stale) return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.connectedStale', { system: 'QuickBooks', org: connected.source.companyName ?? '' });
    return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksConnected', { org: connected.source.companyName ?? '' });
  });
  app.post('/app/books/quickbooks/read', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!qboReady()) return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotOffered');
    return answerRead(req, reply, 'quickbooks', await readConnectedSystem(readDeps(), s.businessId, 'quickbooks', personOf(s).id));
  });
  app.post('/app/books/quickbooks/write', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    if (!qboReady()) return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotOffered');
    return answerWrite(req, reply, 'quickbooks', await writeBackQuickbooks(readDeps(), s.businessId, personOf(s).id));
  });
  app.post('/app/books/quickbooks/disconnect', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !deps.credentialKey) return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksNotOffered');
    const conn = await withTenantTx(deps.db, bid.value, (tx) => loadConnection(tx, deps.credentialKey!, bid.value, 'quickbooks'));
    // Revoking the refresh token ends Nomi's connection to the company at Intuit too (0212: or it is a stale grant).
    const gaveBack = !conn?.grant ? undefined : qboReady() ? await qboConnector(qboDeps(), 'MAD').revoke(conn.grant) : 'not_given_back' as const;
    await withTenantTx(deps.db, bid.value, (tx) => disconnectSystem(tx, bid.value, 'quickbooks', personOf(s).id, gaveBack));
    if (gaveBack === 'not_given_back') return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.disconnectedStale', { system: 'QuickBooks' });
    return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksDisconnected');
  });
  ledgerAgain('quickbooks', qboReady);
  /**
   * R4 (item 10) — Intuit's DISCONNECT URL: where QuickBooks sends an owner who disconnected Nomi there. It says what
   * that means and changes NOTHING here: a link anyone can open must not disconnect anybody. The next read sees the
   * grant refused and asks to connect again.
   */
  app.get('/app/books/quickbooks/disconnected', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    return flashTo(reply, '/app/settings/books/connections#quickbooks', 'books.flash.quickbooksDisconnectedThere');
  });

  app.get('/app/settings/data/:file', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/setup');
    if (!s) return reply;
    const file = (req.params as { file: string }).file;
    const subject = exportSubjectOf(file.endsWith('.csv') ? file.slice(0, -'.csv'.length) : file);
    if (!subject) return reply.callNotFound();
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) {
      return flashTo(reply, '/app/settings/data', 'data.export.flash.tooMany');
    }
    const sheet = await loadExport(deps.db, s.businessId, subject, localeOf(req));
    await recordExport(deps.db, s.businessId, subject, sheet.rows.length, personOf(s).id);
    const now = new Date();
    return reply
      .type('text/csv; charset=utf-8')
      // The filename is quoted: a browser reads an unquoted one up to the first
      // space, and `nomi-buyers-2026-09-21.csv` has none today but the next
      // subject might. `attachment` so a browser saves rather than renders —
      // a CSV rendered inline is a page of somebody's private messages.
      // The warmth run, phase 9 (V1-380) — named in the reader's plain-letter words, as its page names it.
      .header('content-disposition', `attachment; filename="${csvFilename(downloadName(subject, localeOf(req)), now)}"`)
      // It is her data, freshly read. Nothing between here and her laptop may
      // keep a copy to hand to the next person who asks.
      .header('cache-control', 'no-store')
      .send(csvFile(sheet.header, sheet.rows, show.csvDialectFor(localeOf(req))));
  });

  /**
   * D7 (the data-protection audit, 2026-10-12) — the copy for ONE customer, when
   * they ask what is kept about them: every row of the same person (D3), one
   * file. Owner-only, throttled with the other downloads, written on the
   * business's own audit trail, never cached.
   */
  app.get('/app/conversations/:conversationId/copy.csv', async (req, reply) => {
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const here = `/app/conversations/${encodeURIComponent(conversationId)}#copy`;
    const s = await ownerOnly(req, reply, 'data_rights', here);
    if (!s) return reply;
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) {
      return flashTo(reply, here, 'data.export.flash.tooMany');
    }
    const copy = await loadBuyerCopy(deps.db, s.businessId, conversationId);
    if (!copy) return reply.callNotFound();
    await recordExport(deps.db, s.businessId, 'customer-copy', copy.sheet.rows.length, personOf(s).id);
    const locale = localeOf(req);
    // In the reader's plain letters, as the other downloads are named.
    const name = locale === 'es' ? 'copia-del-cliente' : locale === 'fr' ? 'copie-client' : 'customer-copy';
    return reply
      .type('text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${csvFilename(name, new Date())}"`)
      .header('cache-control', 'no-store')
      .send(csvFile(copy.sheet.header, copy.sheet.rows, show.csvDialectFor(locale)));
  });

  /**
   * The workspace that cannot close itself asks the Nomi team instead.
   *
   * 0126 — closing is the owner's own act (below), for every workspace but
   * the installation's own (the one the access code opens): that one is never
   * erased from inside it, so its owner records a request here and the
   * operator carries it out with tools/erase-workspace.mjs — the same steps
   * closing runs. Any other workspace posting here (a page left open from
   * before closing was a button) is told where it went; nothing is recorded.
   *
   * THE NAME IS TYPED; pressing twice is ONE request (0064's index). A
   * REQUEST NOBODY HEARS IS A ROW IN A TABLE: the operator is told the day it
   * is asked, at LEGAL_CONTACT_EMAIL, after the row is written and never
   * instead of it; the ids and the date, never the note.
   */
  app.post('/app/settings/data/delete', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/data');
    if (!s) return reply;
    if (!(s.businessId === deps.businessId || personOf(s).id === 'owner')) {
      return flashTo(reply, '/app/settings/data#close', 'data.flash.moved');
    }
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const note = String(b['note'] ?? '').trim().slice(0, 500) || null;
    const r = await askWorkspaceDeletion(deps.db, s.businessId, String(b['name'] ?? ''), personOf(s).id, note);
    if (r === 'asked' && deps.systemMail && deps.legalContact) {
      const when = new Date().toISOString().slice(0, 10);
      void deps.systemMail.send({
        to: deps.legalContact,
        subject: `Deletion requested · ${s.businessId}`,
        text: `The installation's own workspace asked for everything to be deleted.\n\n`
          + `workspace: ${s.businessId}\nasked by: ${personOf(s).id}\nasked on: ${when}\n\n`
          + `Follow docs/DATA-DELETION-RUNBOOK.md — offer the export first; tools/erase-workspace.mjs carries it out.\n`,
      }).then(
        (m) => { if (!m.ok) req.log.warn({ reason: m.error }, 'deletion request notice could not be sent'); },
        (e: unknown) => req.log.warn({ err: e }, 'deletion request notice could not be sent'),
      );
    }
    return flashTo(reply, '/app/settings/data#close', `data.flash.${r}` as MessageKey);
  });

  /**
   * 0126 — THE OWNER CLOSES THE WORKSPACE, AND IT IS ERASED AT ONCE (the
   * owner's direction, 2026-10-04: "delete them … when the workspace closes";
   * no grace — the typed name and the asking are the guard, and the copy of
   * everything is one row above on the same page).
   *
   * Owner only, twice: the route (`data_rights`) and the database
   * (`close_workspace` checks the person is this workspace's owner, and takes
   * the workspace from the transaction). Never the installation's own
   * workspace — the one the access code opens — nor a practice copy, nor while
   * a paid plan runs. With no script the first post is answered with a page
   * that asks; then the database erases everything, the session is ended and
   * the owner lands, signed out, on a page that says what happened. Everyone
   * else signed in to it is signed out at their next page (S1: their person is
   * gone). The operator is sent the erasure's ledger line, ids only.
   */
  app.post('/app/settings/data/close', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/data');
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const typed = String(b['name'] ?? '').slice(0, 200);
    if (s.businessId === deps.businessId || personOf(s).id === 'owner') {
      return flashTo(reply, '/app/settings/data#close', 'data.flash.protected');
    }
    const bid = parseBusinessId(s.businessId);
    const name = bid.ok ? await withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ name: string }>`
      select name from businesses where id = ${bid.value}::uuid`.execute(tx)).rows[0]?.name ?? '') : '';
    if (typed.trim().toLocaleLowerCase() !== name.trim().toLocaleLowerCase() || name === '') {
      return flashTo(reply, '/app/settings/data#close', 'data.flash.name_wrong');
    }
    if (b['asked'] !== '1') {
      return reply.type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'data.title'), active: 'settings', bodyHtml: renderCloseAsk(locale, typed, name),
      }));
    }
    // Block 1 #8 (2026-11-06) — the Page's subscription at Meta goes with the workspace: read BEFORE the erasure takes the
    // row, told to Meta AFTER the closure is committed (as suspend-workspace does), a failure recorded, the closure
    // complete either way — nothing of theirs may keep arriving at a webhook for a workspace that no longer exists.
    const mc = deps.metaConnect ?? null;
    const metaPage = mc?.credentialKey && bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => liveMetaAccount(tx, bid.value)).catch(() => null) : null;
    const r = await closeWorkspace(deps.db, s.businessId, typed, personOf(s).id);
    if (r.outcome === 'closed' && metaPage && mc?.credentialKey) {
      try {
        const token = decryptSecret(metaPage.ciphertext, mc.credentialKey).plain;
        await unsubscribeMetaPage({ pageId: metaPage.pageId, token }, mc.graphVersion, mc.fetchImpl);
      } catch (e) {
        req.log.warn({ err: e }, 'the closed workspace\'s Page could not be unsubscribed at Meta');
        if (deps.reportError) void deps.reportError(e, 'web', { route: 'POST /app/settings/data/close (meta unsubscribe)', businessId: s.businessId });
      }
    }
    if (r.outcome === 'refused') {
      req.log.error({ err: r.error }, 'closing a workspace was refused by the erasure');
      if (deps.reportError) void deps.reportError(r.error, 'web', { route: 'POST /app/settings/data/close', businessId: s.businessId });
      return flashTo(reply, '/app/settings/data#close', 'data.flash.eraseRefused');
    }
    if (r.outcome !== 'closed') {
      return flashTo(reply, '/app/settings/data#close', ({
        name_wrong: 'data.flash.name_wrong', protected: 'data.flash.protected', paid: 'data.flash.paid',
        not_owner: 'staff.notAllowed', busy: 'data.flash.busy', books_first: 'data.flash.booksFirst', papers_first: 'data.flash.papersFirst',
      } as const)[r.outcome]);
    }
    facts.evict(s.businessId);
    liveness.evictBusiness(s.businessId);
    if (deps.systemMail && deps.legalContact) {
      const mail = erasureNotice('workspace', r.line ? [r.line] : []);
      void deps.systemMail.send({ to: deps.legalContact, ...mail }).then(
        // D12 (0141) — noted once it went; if it did not, the fifteen-minute job sends the line.
        async (m) => { if (!m.ok) req.log.warn({ reason: m.error }, 'workspace erasure notice could not be sent'); else await markLedgerMailed(deps.db, ledgerIds(r.line ? [r.line] : [])); },
        (e: unknown) => req.log.warn({ err: e }, 'workspace erasure notice could not be sent'),
      );
    }
    setCookie(reply, '', 0);
    return reply.redirect('/closed');
  });

  app.post('/app/settings/data/withdraw', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/data');
    if (!s) return reply;
    const id = String((req.body as { id?: string } | undefined)?.id ?? '');
    const r = UUID.test(id)
      ? await withdrawDeletion(deps.db, s.businessId, id, personOf(s).id)
      : 'failed';
    return flashTo(reply, '/app/settings/data', `data.flash.${r}` as MessageKey);
  });

  /**
   * The password, changed against the present one. One function for the older route and for Account's one Save
   * (rule 104): what it answers is the notice's key, and for a refusal about one field, which field.
   */
  const changePassword = async (s: OwnerSession, reply: FastifyReply, current: string, next: string):
    Promise<{ readonly key: MessageKey; readonly field?: 'current' | 'next' }> => {
    const bid = parseBusinessId(s.businessId);
    const mine = bid.ok ? await loginOfPerson(deps.db, bid.value, personOf(s).id).catch(() => null) : null;
    if (!bid.ok || !mine) return { key: 'account.flash.failed' };
    if (!loginThrottle.allow(`pw:${personOf(s).id}`, Date.now())) return { key: 'account.flash.failed' };
    if (!(await verifyPassword(current, mine.passwordHash))) return { key: 'account.flash.wrong', field: 'current' };
    if (next.length < PASSWORD_MIN || next.length > PASSWORD_MAX) return { key: 'account.flash.short', field: 'next' };
    const saved = await setPassword(deps.db, bid.value, personOf(s).id, await hashPassword(next)).catch(() => false);
    if (saved) {
      // S1 — every OTHER session she has open ends now; this one is re-issued
      // with the new password's stamp, so she stays on the page she is on.
      liveness.evict(livenessKey(s.businessId, personOf(s).id));
      const pv = await passwordVersionOf(s.businessId, personOf(s).id);
      setCookie(reply, codec.sign({ businessId: s.businessId, exp: Date.now() + SESSION_TTL_MS, person: personOf(s), ...(pv === undefined ? {} : { pv }) }),
        Math.floor(SESSION_TTL_MS / 1000));
    }
    return { key: saved ? 'account.flash.changed' : 'account.flash.failed' };
  };
  app.post('/app/settings/account/password', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as { current?: string; next?: string };
    const r = await changePassword(s, reply, String(b.current ?? ''), String(b.next ?? ''));
    return flashTo(reply, '/app/settings/account', r.key, { n: PASSWORD_MIN });
  });

  /**
   * The language a person reads Nomi in: the cookie, and for the signed-in OWNER the language their alerts use (a
   * colleague switching their own page leaves the owner's alerts alone; a link from another site switches the page
   * but never the alerts — the IDOR audit, 2026-10-08). One function for `/locale` and for Account's one Save.
   */
  const applyLocale = async (req: FastifyRequest, reply: FastifyReply, set: Locale): Promise<void> => {
    setLocaleCookie(reply, set);
    const s = sessionOf(req);
    const bid = s && personOf(s).isOwner && req.headers['sec-fetch-site'] !== 'cross-site' ? parseBusinessId(s.businessId) : null;
    if (bid?.ok) {
      try {
        await withTenantTx(deps.db, bid.value, (tx) =>
          sql`update businesses set owner_locale = ${set} where id = ${bid.value}`.execute(tx));
      } catch { /* best-effort: the cookie already applied the switch */ }
    }
  };

  /**
   * Rule 104 — Account's ONE Save: the password (only when the person filled its fields) and the language. Checked
   * first: a refusal about the password sends the page back with the reason under its field and nothing saved, the
   * language included. A password is never drawn back.
   */
  app.post(ACCOUNT_SAVE, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as { current?: string; next?: string; language?: string; name?: string };
    const current = String(b.current ?? ''), next = String(b.next ?? '');
    const language = parseLocale(b.language);
    const bid = parseBusinessId(s.businessId);
    const mine = bid.ok ? await loginOfPerson(deps.db, bid.value, personOf(s).id).catch(() => null) : null;
    const named = await accountName(s);
    const sentBack = (errors: { current?: string; next?: string; name?: string }) => reply.code(422).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'settingsArea.account'), active: 'settings',
      bodyHtml: renderAccount({ email: mine?.email ?? null, passwordMin: PASSWORD_MIN, recovery: recoveryOn, accountant: personOf(s).kind === 'accountant',
        errors, ...(language ? { keptLanguage: language } : {}),
        ...(named.name !== undefined ? { name: b.name ?? named.name, ...(errors.name ? { nameError: errors.name } : {}) } : {}) }, locale, null),
    }));
    let changed = false;
    // Jury fix S4 (2026-12-04): the person's own name, saved with the page's one Save. Checked before anything is
    // written, and written only after the password: a refused Save changes nothing.
    const renaming = named.name !== undefined && typeof b.name === 'string' && b.name.trim() !== named.name.trim();
    if (renaming) {
      const v = validatePerson(b.name);
      if (!v.ok) return sentBack({ name: t(locale, `people.flash.${v.error}` as MessageKey) });
    }
    if (current !== '' || next !== '') {
      if (current === '') return sentBack({ current: t(locale, 'set.account.pw.both') });
      if (next === '') return sentBack({ next: t(locale, 'set.account.pw.both') });
      const r = await changePassword(s, reply, current, next);
      if (r.field) return sentBack({ [r.field]: t(locale, r.key, { n: PASSWORD_MIN }) });
      if (r.key !== 'account.flash.changed') return flashTo(reply, ACCOUNT_SAVE, r.key, { n: PASSWORD_MIN });
      changed = true;
    }
    if (renaming) {
      const r = await renamePerson(deps.db, s.businessId, personOf(s).id, b.name ?? null);
      if (r.code !== 'renamed') return sentBack({ name: t(locale, `people.flash.${r.code}` as MessageKey) });
      facts.evict(s.businessId);
      // The session carries the person's name (the page's frame reads it): re-issued with the new one.
      const pv = await passwordVersionOf(s.businessId, personOf(s).id);
      setCookie(reply, codec.sign({ businessId: s.businessId, exp: Date.now() + SESSION_TTL_MS, person: { ...personOf(s), name: r.name },
        ...(pv === undefined ? {} : { pv }) }), Math.floor(SESSION_TTL_MS / 1000));
    }
    if (language && language !== locale) await applyLocale(req, reply, language);
    return flashTo(reply, ACCOUNT_SAVE, changed ? 'account.flash.changed' : 'set.flash.saved');
  });

  // V1 close-out — Setup signs out with a BUTTON (a form that posts here):
  // ending the session is an action, not a place. The address itself still
  // signs out for anything that learned it as a link.
  // 0243 — and the session ends on the server too: before, the browser was only told to forget the cookie, and a copy
  // of it kept opening the app until it expired (a week). A session signed before 0243 carries no id and cannot be
  // ended this way; it expires as it always did.
  const logout = async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req);
    if (s?.sid) {
      await endedSessions.end(s.sid, s.exp, Date.now())
        .catch((e: unknown) => req.log.warn({ err: e }, 'a signed-out session could not be recorded; it ends in this process only'));
    }
    setCookie(reply, '', 0);
    return reply.redirect('/login');
  };
  app.get('/logout', logout);
  app.post('/logout', logout);

  // ADR-0008: public language switch. Sets the yf_locale cookie, returns to `next`.
  app.get('/locale', async (req, reply) => {
    const q = req.query as { set?: string; next?: string };
    const set = parseLocale(q.set);
    const next = localPath(q.next) ?? '/app';
    // Persist for the logged-in OWNER so WhatsApp alerts use the same language (`applyLocale`).
    if (set) await applyLocale(req, reply, set);
    return reply.redirect(next);
  });

  // ── Operations Home (M16.2b) — "what needs my attention today?" ──────────
  // The landing page now renders the M16.2a operations snapshot: the read model
  // is the boundary, so this route composes loadOperationsSnapshot +
  // renderOperationsHome and queries nothing else. Counts only; no new metrics.
  app.get('/app', authed('home', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    const decisionRevision = bid.ok ? await todayDecisionRevision(deps.db, bid.value) : undefined;
    // Phase B: Today composes two EXISTING read models — the operations snapshot
    // and the pilot feedback loop. No new query, no new storage.
    // M34.10 — plus the insights, which are the only part of this page that
    // tells the owner what to DO rather than what happened.
    // The warmth run (phase 2) — plus the day in three zones: who waits for
    // you (the Inbox's own rows), what the assistant handled, three figures.
    const [snapshot, insights, today] = await Promise.all([
      // A1 — HER business, from her session. This read the environment's one
      // business, which was the same thing until a second factory could sign in.
      loadOperationsSnapshot(deps.db, s.businessId, 'today', deps.provider, messagingEnabled),
      loadInsights(deps.db, s.businessId, personOf(s).id),
      loadToday(deps.db, s.businessId, personOf(s).id, new Date()),
    ]);
    // The approved Today layout uses the same readers and approval commands on every installation.
    {
      const person = personOf(s);
      const now = new Date();
      const loaded = await loadSplitData(deps.db, s.businessId, { showBooks: booksShown() && booksMay(person, 'see'), needs: today.needs.review ? [today.needs.review, ...today.needs.rows] : today.needs.rows }, now);
      const data = { ...loaded, booksOffer: !booksShown() && person.isOwner };
      return {
        title: t(locale, 'split.title'), wide: true,
        split: splitRail(person, locale),
        // The notice a refusal sent here (a team member who opened the books, rule 122) is drawn, not dropped.
        bodyHtml: flashBanner(takeFlash(req, reply)) + renderSplitToday(snapshot, locale, today, renderInsights(insights, locale, { bare: true }), data, now),
        live: liveRegion(locale, todayWatch(todayMark(snapshot.attention, snapshot.providerRefusing === true, decisionRevision), data.decision !== null)),
      };
    }
  }));

  // ── M9.3 Inbox: list, detail, and the ONE approval action ────────────────
  // A — Buyers is the one list of every buyer (Customers merged into it): a
  // tab, a search and a page, each from the address, so every door keeps
  // what the owner was looking at.
  app.get('/app/inbox', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const query = (req.query ?? {}) as { filter?: unknown; q?: unknown; after?: unknown; before?: unknown; lens?: unknown; label?: unknown; stage?: unknown; channel?: unknown };
    const requested = query.filter;
    // The warmth run, phase 4 — two lenses on one list, the lens in the address.
    const lens = lensOf(query.lens);
    const ask = { q: query.q, after: query.after, before: query.before, lens, label: query.label };
    const searching = typeof ask.q === 'string' && ask.q.trim() !== '';
    // Jury fix C9 (DESK-4) — "Mine" is a view again, and "Unassigned" beside it, where two or more people answer
    // customers. Alone, both mean the whole list: their addresses lead to it, keeping the lens and the search.
    if ((requested === 'mine' || requested === 'unassigned') && (await loadPeople(deps.db, s.businessId)).length < 2) {
      return reply.redirect(buyersHref({ lens, q: searching ? searchOf(ask.q) : '' }));
    }
    const me = personOf(s).id;
    // "All" is the list itself; a narrowing is "Needs you" (Today's doors),
    // "Did not send" or "Deletion requests" (rule 18).
    // CC-26 — the list's mark BEFORE the list: a change between the two reads
    // is announced once too often, never lost.
    const bid = parseBusinessId(s.businessId);
    const mark = bid.ok ? await buyersMark(deps.db, bid.value) : null;
    // The approved Inbox uses the existing list definitions and every supported view.
    {
      const view: InboxFilter = requested === 'pending' || requested === 'blocked' || requested === 'deletion' || requested === 'quiet' || requested === 'assistant' || requested === 'team' || requested === 'all' || requested === 'snoozed' || requested === 'done' || requested === 'notcustomers' || requested === 'mine' || requested === 'unassigned'
        ? requested
        // It opens on who needs the owner while someone does; a find looks across everyone.
        : !searching && (needsYouCount() ?? 0) > 0 ? 'pending' : 'all';
      const source = new URL(safeInboxReturn(req.url) ?? '/app/inbox', 'http://localhost');
      source.searchParams.set('filter', view);
      const shown = { ...await loadInboxList(deps.db, s.businessId, view, me, { ...ask, stage: query.stage, channel: query.channel, views: true }),
        returnHref: safeInboxReturn(source.pathname + source.search) ?? '/app/inbox' };
      return reply.type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'nav.inbox'), active: 'inbox', wide: true, split: splitRail(personOf(s), locale),
        bodyHtml: renderSplitInbox(shown, locale, new Date(), await loadPeople(deps.db, s.businessId)),
        ...(mark && bid.ok ? { live: liveRegion(locale, buyersWatch(mark, buyersHref({ filter: view, lens, q: shown.query ?? '', label: shown.label?.id ?? null, stage: stageOf(query.stage), channel: shown.channel ?? null, explicit: true }))) } : {}),
      }));
    }
  });

  app.get('/app/inbox/:conversationId', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const conversationId = (req.params as { conversationId: string }).conversationId;
    // ONE clock for the request: the loader decides whether a closure blocks a
    // date with the same "now" the renderer uses for its timestamps.
    const now = new Date();
    // CC-25 — `before` pages the transcript back; anything else is the newest window.
    const before = (req.query as { before?: unknown } | undefined)?.before;
    // CC-26 — the conversation's mark BEFORE the page: a message that lands
    // between the two reads is announced once too often, never lost.
    const bid = parseBusinessId(s.businessId);
    const mark = bid.ok ? await conversationMark(deps.db, bid.value, conversationId) : null;
    const loaded = await loadConversationDetail(deps.db, s.businessId, conversationId, now, before);
    // Phase 5 — the assistant at work on it: said in place, and the page's script draws the reply in.
    const detail = loaded && bid.ok && !loaded.transcript?.older
      ? { ...loaded, working: await assistantWorking(deps.db, bid.value, conversationId) } : loaded;
    if (!detail) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.inbox'), active: 'inbox',
      bodyHtml: missingPage(locale, t(locale, 'inbox.notFound'), { href: '/app/inbox', label: t(locale, 'inbox.detail.back') }),
    }));
    const flash = takeFlash(req, reply);
    // G11 — the proof link as a buyer would open it, built from the address
    // this installation is reachable at. Absent, the row says so.
    const withProof = {
      ...detail,
      proof: { ...detail.proof, url: detail.proof.token ? proofUrl(deps.publicBaseUrl, detail.proof.token) : null },
      // S1 (0195) — the saved replies in use, for the reply box.
      savedReplies: bid.ok ? (await withTenantTx(deps.db, bid.value, (tx) => listSavedReplies(tx, bid.value))).map((r) => ({ id: r.id, title: r.title })) : [],
      // Phase 2c — the proforma's link the same way.
      order: detail.order?.proforma?.token
        ? { ...detail.order, proforma: { ...detail.order.proforma, url: proformaUrl(deps.publicBaseUrl, detail.order.proforma.token) } }
        : detail.order,
    };
    /**
     * The design pass — the panes: the list this conversation came from (Buyers'
     * own, its default tab) and the customer it is with, with their dates from
     * the calendar's own loader. The stylesheet decides which a screen shows.
     */
    const me = personOf(s).id;
    const people = await loadPeople(deps.db, s.businessId);
    // 0223 — opened: before the list beside it is read, so this row is not bold there.
    if (bid.ok) await markConversationOpened(deps.db, bid.value, conversationId);
    // 0250 (jury fix C9) — and opened by this person; who else on the team has it open now.
    if (bid.ok) await markReaderOpened(deps.db, bid.value, conversationId, me);
    const viewers = bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => viewersOf(tx, conversationId, isPersonId(me) ? me : null)) : [];
    // A record returns to the exact Inbox scope, page and row it came from.
    const returnHref = safeInboxReturn((req.query as { from?: unknown } | undefined)?.from) ?? '/app/inbox';
    const source = new URL(returnHref, 'http://localhost').searchParams;
    const requestedView = source.get('filter');
    const listFilter: InboxFilter = requestedView === 'pending' || requestedView === 'quiet' || requestedView === 'assistant'
      || requestedView === 'team' || requestedView === 'blocked' || requestedView === 'deletion' || requestedView === 'snoozed' || requestedView === 'done' || requestedView === 'notcustomers' || requestedView === 'mine' || requestedView === 'unassigned' ? requestedView : 'all';
    const list = { ...await loadInboxList(deps.db, s.businessId, listFilter, me, {
      q: source.get('q'), lens: lensOf(source.get('lens')), label: source.get('label'), stage: source.get('stage'), channel: source.get('channel'),
      after: source.get('after') ?? undefined, before: source.get('before') ?? undefined, views: true,
    }), returnHref };
    // The owner, 2026-11-29: the pane beside a conversation is Copilot alone ("there should be no customer"): the customer's
    // facts are their card and their page (labels included), so only what the head's catch-up line reads is loaded here.
    const customer = bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => loadCustomerPanel(tx, conversationId)) : null;
    // The warmth run, phase 5 — the catch-up strip over the messages: their face, what they bought, where things stand.
    const catchUp = customer && bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => loadCatchUp(tx, customer, conversationId, now)) : null;
    // 0128 — whether the model provider refuses for billing, said on the page while it lasts.
    const refusing = await providerRefusing(deps.db);
    const followUps = bid.ok ? await withTenantTx(deps.db, bid.value, tx => followUpsOf(tx, bid.value, conversationId)) : [];
    // Jury fix D4 — Send is switched off, with its reason, when pressing it would be refused: the same question the act
    // route asks (`ownerSendVerdict`), asked before the press. The line that answers a stop is let past it, as there.
    const pendingId = detail.pendingDraft?.draftId;
    const sendOff = pendingId && bid.ok ? await (async () => {
      const notice = UUID.test(pendingId) ? (await withTenantTx(deps.db, bid.value, (tx) => draftNotice(tx, bid.value, pendingId))) === 'opt_out' : false;
      const v = await ownerSendVerdict(bid.value, conversationId, { notice });
      return v === 'window_closed' || v === 'not_allowlisted' || v === 'opted_out' ? v : null;
    })().catch(() => null) : null;
    // J7 — a team lead is shown the choice of assistant (read from their row, so a role change holds at once).
    const leadHere = await mayNow(s, 'assign_assistant');
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: detail.buyer ?? t(locale, 'common.buyer'), active: 'inbox', wide: true,
      // A5.2 — this page is about ONE conversation, so it says its assistant's name.
      bodyHtml: withAssistantName(detail.assistantName, () => renderPanes(
        // Phase 9 (V1-257) — and the open conversation, when the tab beside it does not list it.
        renderListPane(list, locale, now, conversationId, people,
          list.conversations.find((c) => c.conversationId === conversationId)
            ?? { ...paneRowOf(detail), ...(customer ? { clientId: customer.clientId } : {}) }),
        renderConversationDetail({ ...withProof, catchUp, providerRefusing: refusing, sendOff, viewers }, locale, now, flash, { ...personOf(s), lead: leadHere }, { returnHref })
          + renderFollowUps(locale, followUps, personOf(s).isOwner, now),
        '', { conversationId, locale })),
      // CC-26 — and its line names the same assistant.
      ...(mark && bid.ok ? { live:
        withAssistantName(detail.assistantName, () => liveRegion(locale, conversationWatch(conversationId, mark, detail.working === true && detail.ownership === 'AI'))) } : {}),
    }));
  });

  /**
   * CC-26 — HAS ANYTHING ARRIVED SINCE THIS PAGE WAS DRAWN?
   *
   * Asked by the page's own script (`liveScript.ts`) every twenty seconds while
   * the tab is in view, with the mark the page was drawn at; answered by
   * comparing it with the mark now (`src/api/web/live.ts`). Everyone signed in
   * may ask — owner and staff see the same buyers — and a stopped assistant or
   * a paused business changes nothing here: a buyer who writes is still news.
   *
   * Signed out, the script is told so plainly (401) and stops; a person who
   * types this address into a browser is sent to sign in, like every address
   * here. Another business's conversation is not found (404). Never kept by a
   * cache: the answer is about now.
   */
  const liveAsk = (kind: LiveKind) => async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    if (!s || !bid || !bid.ok) {
      return String(req.headers['accept'] ?? '').includes('application/json')
        ? reply.code(401).header('cache-control', 'no-store').send({ news: false })
        : reply.redirect('/login');
    }
    const q = (req.query ?? {}) as { since?: unknown };
    const id = String((req.params as { conversationId?: string } | undefined)?.conversationId ?? '');
    // 0250 (jury fix C9) — an open conversation's page asking for news says its reader is still there.
    if (kind === 'conversation' && s.person) await markReaderSeen(deps.db, bid.value, id, s.person.id);
    const answer = await liveAnswer(deps.db, bid.value, kind, q.since, id);
    // …and who else has it open now, in the reader's words: the head's line and Send's question follow without a reload.
    if (kind === 'conversation' && answer.status === 200) {
      const me = personOf(s).id, locale = localeOf(req);
      const names = await withTenantTx(deps.db, bid.value, (tx) => viewersOf(tx, id, isPersonId(me) ? me : null));
      const viewing = names.length > 0
        ? { line: t(locale, 'conv.viewing', { who: names.join(', ') }), ask: t(locale, 'conv.send.viewing', { who: names.join(', ') }) }
        : { line: '', ask: '' };
      return reply.code(200).header('cache-control', 'no-store').send({ ...answer.said, viewing });
    }
    return reply.code(answer.status).header('cache-control', 'no-store').send(answer.said);
  };
  // Asked three times a minute by every open tab: its request lines would bury
  // the log. A fault is still written (an error is above `warn`).
  const quiet = { logLevel: 'warn' } as const;
  // The home run — Home's own address; the old one still answers, for a tab drawn before the rename.
  app.get('/app/live/home', quiet, liveAsk('today'));
  app.get('/app/live/today', quiet, liveAsk('today'));
  app.get('/app/live/buyers', quiet, liveAsk('buyers'));
  app.get('/app/live/conversation/:conversationId', quiet, liveAsk('conversation'));
  app.get('/app/live/channels', quiet, liveAsk('channels'));
  app.get('/app/live/billing', quiet, liveAsk('billing'));
  /**
   * The warmth run, phase 8 — the rail's question, from every signed-in page
   * (`railAnswer` in live.ts): how many customers need this reader now, and,
   * when that rose, who and why, for the toast. Counted for the reader, as the
   * rail is; signed out, 401 and the script stops, as above.
   */
  app.get('/app/live/rail', quiet, async (req, reply) => {
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    if (!s || !bid || !bid.ok) {
      return String(req.headers['accept'] ?? '').includes('application/json')
        ? reply.code(401).header('cache-control', 'no-store').send({ n: 0 })
        : reply.redirect('/login');
    }
    const answer = await railAnswer(deps.db, bid.value, personOf(s).id, ((req.query ?? {}) as { since?: unknown }).since);
    return reply.code(answer.status).header('cache-control', 'no-store')
      .send(answer.status === 200 ? railSaid(localeOf(req), answer) : { n: 0 });
  });

  // CH2 — what to check at each step of connecting a Page, and why.
  // Phase 9 — it lights Setup, where the Channels page it belongs to sits, and
  // speaks of the step list only where this installation shows one (CH1).
  app.get('/app/settings/channels/meta/help', authed('settings', async (_s, _req, locale) => ({
    title: t(locale, 'help.meta.title'),
    bodyHtml: renderMetaHelp(locale, { statusShown: !!(deps.metaConnect?.login && deps.metaConnect.credentialKey) }),
  })));

  // The ONLY mutation: resolve a pending draft through applyOwnerCommand.
  // POST only; Post/Redirect/Get so a refresh never re-submits.
  //
  // CC-25 — every action on a conversation sends her back through
  // `conversationUrl` (`#latest`): onto the notice it leaves, drawn under the
  // newest message, with the next thing to do under that. Back to the bare
  // address, she landed at the top of the page and scrolled down to where she
  // had been.
  // G10 (decision 38) — translate a waiting reply for its owner to check. Kept
  // on the draft for the owner's eyes only: never sent, never offered as the
  // reply. A model call, so it is held to the day's allowance and counted.
  app.post('/app/inbox/:conversationId/translate', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const locale = localeOf(req);
    const back = conversationUrl(cid);
    const draftId = String((req.body as { draftId?: string } | undefined)?.draftId ?? '');
    const draft = /^[0-9a-f-]{36}$/i.test(draftId) ? await withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ draft_text: string }>`
      select draft_text from drafts where id = ${draftId}::uuid and conversation_id = ${cid}::uuid and status = 'pending'`
      .execute(tx)).rows[0]).catch(() => undefined) : undefined;
    if (!draft) return flashTo(reply, back, 'inbox.flash.translate.gone');
    if (!deps.draftTranslator) return flashTo(reply, back, 'inbox.flash.translate.unavailable');
    // H3 (jury fix, 0258) — a translation for the person reading is Copilot's spend, held to Copilot's own allowance.
    if ((await withTenantTx(deps.db, bid.value, (tx) => copilotAllowanceOf(tx))).used) return flashTo(reply, back, 'inbox.flash.translate.allowance');
    const done = await deps.draftTranslator.translate({ text: draft.draft_text, toLanguage: TRANSLATE_INTO[locale] }).catch(() => null);
    if (done) await recordSpendAlone(deps.db, s.businessId, { llmCalls: 1, ...done.usage }, { turn: false, copilot: true });
    if (!done) return flashTo(reply, back, 'inbox.flash.translate.failed');
    await withTenantTx(deps.db, bid.value, (tx) => sql`
      update drafts set translation = ${done.text.slice(0, 8000)}, translation_locale = ${locale}, translated_at = now()
       where id = ${draftId}::uuid and status = 'pending'`.execute(tx));
    return reply.redirect(back);
  });

  // R2 (0106) — "this is me testing": the owner's own test messages to the shop
  // count toward nothing on the ramp. Owner only: it changes what the ramp counts.
  app.post('/app/inbox/:conversationId/testing', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'capability_grant', '/app/inbox');
    if (!s) return reply;
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(cid)) return reply.redirect('/app/inbox');
    const on = String((req.body as { testing?: string } | undefined)?.testing ?? '') === 'on';
    await withTenantTx(deps.db, bid.value, (tx) => sql`
      update conversations set owner_testing = ${on} where id = ${cid}::uuid and business_id = ${bid.value}::uuid`.execute(tx));
    return flashTo(reply, conversationUrl(cid), on ? 'conv.testing.flash.on' : 'conv.testing.flash.off');
  });

  // Jury fix C7 (0248, DESK-32) — spam, blocked, not a customer; or brought back (an empty kind). Anyone who works the
  // Inbox (owner and staff); the accountant never reaches a conversation. Marking rejects the sender's waiting drafts.
  app.post('/app/inbox/:conversationId/not-customer', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    if (personOf(s).kind === 'accountant') return reply.redirect('/app/inbox');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const raw = (req.body as { kind?: unknown } | undefined)?.kind;
    const kind = notCustomerKindOf(raw);
    if (raw !== '' && kind === null) return reply.redirect(conversationUrl(cid));
    const changed = await withTenantTx(deps.db, bid.value, (tx) => markNotCustomer(tx, bid.value, cid, kind, personOf(s).id));
    if (!changed) return reply.redirect(conversationUrl(cid));
    return flashTo(reply, conversationUrl(cid), kind ? 'conv.notCustomer.flash.marked' : 'conv.notCustomer.flash.back');
  });

  // 0245 — a conversation set aside, brought back, and a note for the team. Anyone signed in who works the Inbox;
  // nothing here sends anything, and the customer's next message outdates a snooze or a "done" by itself.
  for (const step of ['snooze', 'done', 'reopen', 'note'] as const) {
    app.post(`/app/inbox/:conversationId/${step}`, async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const cid = (req.params as { conversationId: string }).conversationId;
      const bid = parseBusinessId(s.businessId);
      if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
      const body = (req.body ?? {}) as { for?: string; note?: string };
      if (step === 'snooze') {
        const choice = snoozeForOf(body.for);
        if (choice) await snoozeConversation(deps.db, bid.value, cid, snoozeUntil(choice, new Date(), workspaceZone()));
      } else if (step === 'done') await markConversationDone(deps.db, bid.value, cid);
      else if (step === 'reopen') await bringConversationBack(deps.db, bid.value, cid);
      else await addStaffNote(deps.db, bid.value, cid, String(body.note ?? ''), personOf(s));
      return reply.redirect(conversationUrl(cid));
    });
  }

  app.post('/app/inbox/:conversationId/act', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const body = (req.body ?? {}) as { draftId?: string; command?: string; edit?: string; cut?: string; vouch?: string; teach?: string; next?: string };
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !body.draftId) return reply.redirect(conversationUrl(conversationId));
    // R2 (docs/PRE-LAUNCH.md) — the draft must be THIS conversation's. Every check below (the window, the allowlist,
    // the kept edit) is asked of the conversation in the address, so a draft of another conversation posted here
    // would have gone past them. Here it is not found, and nothing is done.
    const ownConversation = UUID.test(conversationId) && UUID.test(body.draftId)
      ? await withTenantTx(deps.db, bid.value, (tx) => draftConversationOf(tx, bid.value, body.draftId!)) : null;
    if (ownConversation === null || ownConversation !== conversationId.toLowerCase()) {
      return flashTo(reply, conversationUrl(conversationId), 'inbox.flash.not_found');
    }
    facts.evict(s.businessId);   // D — the first approved reply is the last setup step

    // Jury fix D5 (DESK-29, AGENT-6) — the draft card's own fixes. Nothing here sends: Remove takes the clause out and
    // keeps what is left as the owner's edit; "It's right — save it" allows the claim (the owner's alone) and keeps the
    // box as it was. Each reads the words from the box as posted, never from the button: a claim or a figure the box
    // no longer holds is said to be gone, and nothing is written.
    // Jury fix D7c (0252) — with what is true of the product the conversation is about, as the guard reads it.
    // The product this conversation is about, if one: the claims guard, a vouch and a taught answer all read it.
    const aboutProduct = (tx: Tx): Promise<string | null> => sql<{ p: string | null }>`select identified_product_id::text as p
      from conversation_state where conversation_id = ${conversationId}::uuid`.execute(tx).then((r) => r.rows[0]?.p ?? null);
    const allowedClaims = async (): Promise<string[]> => withTenantTx(deps.db, bid.value, async (tx) =>
      (await tenantRepos(tx, bid.value).catalog.claimsPolicy(await aboutProduct(tx))).filter((c) => c.allowed).map((c) => `${c.kind}:${c.claimKey}`));
    const box = body.edit ?? '';
    const keepBox = async (text: string): Promise<void> => {
      const drafted = await withTenantTx(deps.db, bid.value, (tx) => draftTextOf(tx, bid.value, body.draftId!));
      if (drafted === null || !sameWords(drafted, text)) {
        await withTenantTx(deps.db, bid.value, (tx) => keepDraftEdit(tx, bid.value, body.draftId!, text.trim()));
      }
    };
    if (!body.command && typeof body.cut === 'string') {
      const [what, ...rest] = body.cut.split(':');
      const phrase = what === 'claim'
        ? openClaims(box, await allowedClaims()).find((c) => `${c.kind}:${c.claimKey}` === rest.join(':'))?.matchedText ?? null
        : what === 'figure' && rest.join(':').length <= 40 ? rest.join(':') : null;
      const cut = phrase ? cutPhrase(box, phrase) : null;
      if (!cut) return flashTo(reply, conversationUrl(conversationId), 'card.d5.flash.gone');
      if (!cut.text.trim()) return flashTo(reply, conversationUrl(conversationId), 'card.d5.flash.empty');
      await keepBox(cut.text);
      return flashTo(reply, conversationUrl(conversationId), 'card.d5.flash.removed');
    }
    if (!body.command && typeof body.vouch === 'string') {
      if (!mayDo(personOf(s), 'price_rules')) return flashTo(reply, conversationUrl(conversationId), 'staff.notAllowed');
      const claim = openClaims(box, await allowedClaims()).find((c) => `${c.kind}:${c.claimKey}` === body.vouch);
      if (!claim) return flashTo(reply, conversationUrl(conversationId), 'card.d5.flash.gone');
      const forProduct = await withTenantTx(deps.db, bid.value, async (tx) => {
        const p = await aboutProduct(tx);
        await vouchClaim(tx, bid.value, claim.kind, claim.claimKey, personOf(s).id, p);
        return p !== null;
      });
      if (box.trim()) await keepBox(box);
      return flashTo(reply, conversationUrl(conversationId), forProduct ? 'card.d5.flash.vouchedProduct' : 'card.d5.flash.vouched');
    }
    // "Remove 'CE certified' and send": every claim the box makes that is not allowed comes out, then it goes as the
    // owner's edit through the one path below. One that cannot come out cleanly sends nothing; the box is kept.
    if (body.command === 'cutsend') {
      const cut = cutClaims(box, openClaims(box, await allowedClaims()));
      if (cut === null) {
        if (box.trim()) await keepBox(box);
        return flashTo(reply, conversationUrl(conversationId), 'card.d5.flash.notClean');
      }
      body.command = 'send';
      body.edit = cut;
    }

    // The design pass — the approval card's one Send posts what is in the box:
    // the draft's own words go as the draft (发送), anything else as the
    // owner's edit (改). The approval path below is the same either way. An
    // empty box sends nothing, and says so.
    if (body.command === 'send') {
      const text = body.edit ?? '';
      if (!text.trim()) return flashTo(reply, conversationUrl(conversationId), 'inbox.flash.empty');
      const drafted = UUID.test(body.draftId)
        ? await withTenantTx(deps.db, bid.value, (tx) => draftTextOf(tx, bid.value, body.draftId!)) : null;
      body.command = drafted !== null && sameWords(drafted, text) ? '发送' : '改';
      body.edit = text.trim();
    }

    // G10 — the question the reply route asks, asked here too. Approving said
    // "sent" when the gate was about to refuse it. Live, and this buyer cannot
    // be reached RIGHT NOW (his window is shut, or he is not on her pilot
    // list): the draft stays pending and she is told why — when he writes
    // again she approves it then. Not live at all: unchanged — an approval
    // before going live is her decision recorded, and she is told nothing went.
    const sends = body.command === '发送' || body.command === '改';
    // 0135 — the line that answers a stop, sent as written, is let past the stop it answers.
    const notice = body.command === '发送' && UUID.test(body.draftId)
      ? (await withTenantTx(deps.db, bid.value, (tx) => draftNotice(tx, bid.value, body.draftId!))) === 'opt_out' : false;
    const verdict = sends ? await ownerSendVerdict(bid.value, conversationId, { notice }) : 'ok';
    if (verdict === 'window_closed' || verdict === 'not_allowlisted' || verdict === 'opted_out') {
      // CC-24 — refused before it reached the draft service: the edit is kept on
      // the draft all the same, and the edit box opens with it.
      if (body.command === '改') {
        await withTenantTx(deps.db, bid.value, (tx) => keepDraftEdit(tx, bid.value, body.draftId!, body.edit ?? ''));
      }
      return flashTo(reply, conversationUrl(conversationId), `inbox.blocked.${verdict}` as MessageKey);
    }
    const notLive = !messagingEnabled || verdict === 'not_activated' || verdict === 'not_connected';

    // 改 carries the owner's text; other commands map straight to the parser.
    const rawReply = body.command === '改' ? `改：${body.edit ?? ''}` : (body.command ?? '');
    const r = await applyOwnerCommand(
      { db: deps.db, now: () => new Date(), kickOutbound: deps.kickOutbound },
      { businessId: bid.value, draftId: body.draftId, rawReply, decidedBy: personOf(s).id, conversationId: ownConversation },
    );
    const key: MessageKey = (r.outcome === 'sent' || r.outcome === 'edited_sent') && notLive
      ? 'inbox.flash.sentNotLive'
      : `inbox.flash.${r.outcome}` as MessageKey;
    // Jury fix D10 (AGENT-26, AGENT-M14) — "Also save this as the answer": once the reply has gone (or been approved
    // before going live), the words that went become the taught answer to this customer's question, as Knowledge's
    // "Answers you gave" would keep them. The owner's alone; a question already decided is left as it is, and said so.
    if (body.teach === '1' && (r.outcome === 'sent' || r.outcome === 'edited_sent') && await mayNow(s, 'answers_given')) {
      const taught = await withTenantTx(deps.db, bid.value, async (tx) => {
        const q = (await sql<{ question: string | null; words: string | null }>`
          select t.input->>'text' as question, coalesce(d.sent_text, d.draft_text) as words
            from drafts d join turns t on t.message_id = d.turn_message_id
           where d.id = ${body.draftId!}::uuid and d.business_id = ${bid.value}::uuid`.execute(tx)).rows[0];
        if (!q?.question || !q.words) return 'invalid' as const;
        // PR 512 review — a conversation about one product teaches that product's answer, never every product's.
        return teachSuggestion(tx, bid.value, { question: q.question, label: q.question.trim().slice(0, 200), content: q.words, actor: personOf(s).id,
          productId: await aboutProduct(tx) });
      }).catch(() => 'invalid' as const);
      if (taught === 'taught' || taught === 'already') {
        return flashTo(reply, conversationUrl(conversationId), `card.d10.flash.${taught}${notLive ? 'NotLive' : ''}` as MessageKey);
      }
    }
    // Jury fix C8 (DESK-6) — sent or set aside from Today's queue: back to Today, where the next reply waits.
    const decided = r.outcome === 'sent' || r.outcome === 'edited_sent' || r.outcome === 'skipped';
    return flashTo(reply, body.next === 'today' && decided ? '/app' : conversationUrl(conversationId), key);
  });

  // ── M16.1 Human takeover: take over / owner reply / return to AI ───────────
  // Ownership moves through src/core/conversation/ownership; the owner reply
  // uses the ONE send path; nothing here is a second approval or send system.
  const takeoverFlash = (reply: FastifyReply, cid: string, outcome: string): FastifyReply => {
    const key: MessageKey = outcome === 'sent' && !messagingEnabled
      ? 'inbox.flash.sentNotLive'
      : `takeover.flash.${outcome}` as MessageKey;
    return flashTo(reply, conversationUrl(cid), key);
  };

  app.post('/app/inbox/:conversationId/takeover', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    // M47 — whoever is signed in takes it, by name.
    const r = await takeOver({ db: deps.db, now: () => new Date() }, { businessId: bid.value, conversationId: cid, actor: personOf(s).id });
    return takeoverFlash(reply, cid, r.outcome);
  });

  /**
   * 0080 — THE OWNER'S TAP ON AN ORDER a customer said yes to.
   *
   * Confirm: the order is created and only then is the customer told, through
   * the same outbound path as an approved draft — so the questions the draft
   * route asks are asked here too. A customer who cannot be reached right now
   * (their window is shut, or they are not on the pilot list) is not told a
   * confirmation that would be refused: the order keeps waiting and the owner
   * is told why. Not live at all: the order is recorded, and the owner is told
   * that nothing was sent.
   *
   * Step in: the proposal is set aside and the conversation is the owner's.
   * Neither is owner-only (core/conversation/people.ts: staff record orders).
   */
  app.post('/app/inbox/:conversationId/order/confirm', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    const proposalId = String((req.body as { proposalId?: string } | undefined)?.proposalId ?? '');
    if (!bid.ok || !proposalId) return reply.redirect(conversationUrl(cid));
    const verdict = await ownerSendVerdict(bid.value, cid);
    if (verdict === 'window_closed' || verdict === 'not_allowlisted' || verdict === 'opted_out') {
      return flashTo(reply, conversationUrl(cid), `inbox.blocked.${verdict}` as MessageKey);
    }
    const notLive = !messagingEnabled || verdict === 'not_activated' || verdict === 'not_connected';
    const r = await confirmOrderProposal(
      { db: deps.db, now: () => new Date(), kickOutbound: deps.kickOutbound },
      // 2026-11-30 — confirming drafts the order's invoice: the books' stand-in customer is named in this reader's language.
      // Only on the tap of someone who may post in the books: they are closed to staff by the database's own policy.
      { businessId: bid.value, conversationId: cid, proposalId, decidedBy: personOf(s).id,
        ...(booksMay(personOf(s), 'post') ? { invoiceFor: t(localeOf(req), 'books.orderParty.name') } : {}) },
    );
    if (r.invoiceError !== undefined && deps.reportError) void deps.reportError(r.invoiceError, 'web', { route: 'POST /app/inbox/:conversationId/order/confirm (invoice draft)', businessId: s.businessId });
    // The conversation already holds an open order: said in words, naming it, with a door to it; the proposal waits.
    if (r.outcome === 'order_open' && r.orderId && r.orderReference) {
      // The door's label is a door's words, not a notice: it has no tone of its own (the notice's is a refusal).
      const door: FlashDoor = { href: `/app/orders/${r.orderId}`, key: 'order.openDoor', params: { number: r.orderReference } };
      return flashTo(reply, conversationUrl(cid), 'order.flash.order_open', { number: r.orderReference }, undefined, door);
    }
    const key: MessageKey = r.outcome === 'confirmed' && notLive
      ? 'order.flash.confirmedNotLive'
      : `order.flash.${r.outcome}` as MessageKey;
    // The invoice it drafted is said, with a door to it.
    if (r.invoiceId) {
      // The door's label is a door's words, not a notice: it has no tone of its own.
      const draft: FlashDoor = { href: `/app/books/invoices/${r.invoiceId}`, key: 'order.invoiceDoor' };
      return flashTo(reply, conversationUrl(cid), [{ key }, { key: 'order.flash.invoiceDrafted' }], undefined, undefined, draft);
    }
    return flashTo(reply, conversationUrl(cid), key);
  });

  /**
   * On PR 345 — "may be saying yes" → a prepared order (src/pipeline/maybeOrder.ts): the owner's judgment that it is a
   * yes, at the price this buyer was given (or the list's, said as such). Nothing is confirmed or sent: the order card
   * that follows has the Confirm. Not owner-only, like that card.
   */
  app.post('/app/inbox/:conversationId/maybe-yes/order', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect(conversationUrl(cid));
    const body = (req.body ?? {}) as Record<string, string | undefined>;
    const r = await prepareOrderFromMaybe(deps.db, {
      businessId: bid.value, conversationId: cid, quantity: Number(body['quantity'] ?? ''),
      email: String(body['email'] ?? ''), by: personOf(s).id,
    });
    return flashTo(reply, conversationUrl(cid), `order.flash.prepare.${r.outcome}` as MessageKey);
  });

  app.post('/app/inbox/:conversationId/order/step-in', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    const proposalId = String((req.body as { proposalId?: string } | undefined)?.proposalId ?? '');
    if (!bid.ok || !proposalId) return reply.redirect(conversationUrl(cid));
    const r = await stepIntoOrder({ db: deps.db, now: () => new Date() },
      { businessId: bid.value, conversationId: cid, proposalId, decidedBy: personOf(s).id });
    return flashTo(reply, conversationUrl(cid), `order.flash.${r.outcome}` as MessageKey);
  });

  /**
   * 0052 — her answer about a message nobody could account for.
   *
   * Not owner-only, for the reason taking a conversation over is not: whoever
   * holds the thread is who can judge whether the buyer has it, and the name
   * goes on the decision either way. "Send it" produces an ordinary queued row,
   * so it meets the gate again like every other message; "leave it" closes it
   * as canceled, which is the honest record — this product never saw it leave.
   */
  const uncertainAction = (path: string, decision: 'send_again' | 'leave_it'): void => {
    app.post(path, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const id = (req.params as { outboundId: string }).outboundId;
      const locale = localeOf(req);
      const r = await decideUncertainSend(deps.db, s.businessId, id, decision, personOf(s).name);
      const key: MessageKey = r.done
        ? (decision === 'send_again' ? 'unsure.flash.again' : 'unsure.flash.left')
        : 'unsure.flash.gone';
      // The worker is what sends; this only asks it to look again.
      if (r.done && decision === 'send_again' && r.conversationId) {
        await (deps.kickDrive ?? (async () => {}))(s.businessId, r.conversationId);
      }
      const where = r.conversationId ? conversationUrl(r.conversationId) : '/app/inbox';
      return flashTo(reply, where, key);
    });
  };
  uncertainAction('/app/outbound/:outboundId/send-again', 'send_again');
  uncertainAction('/app/outbound/:outboundId/leave', 'leave_it');

  // G12 — hand it to a named colleague. Not owner-only: passing work to the
  // person who can answer it IS the job (core/conversation/people.ts).
  app.post('/app/inbox/:conversationId/handto', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const to = String((req.body as { personId?: string } | undefined)?.personId ?? '');
    const r = await handTo({ db: deps.db, now: () => new Date() },
      { businessId: bid.value, conversationId: cid, actor: personOf(s).id, toPersonId: to });
    return r.outcome === 'handed'
      ? flashTo(reply, conversationUrl(cid), 'takeover.flash.handed', { name: r.toName ?? '' })
      : flashTo(reply, conversationUrl(cid), `takeover.flash.${r.outcome}` as MessageKey);
  });

  // A5.4 — hand this buyer to another assistant. Owner-only, by the rule the
  // team page follows: who answers a buyer is who is on the team.
  app.post('/app/inbox/:conversationId/assistant', async (req, reply) => {
    const cid = (req.params as { conversationId: string }).conversationId;
    const back = conversationUrl(cid);
    const s = await ownerOnly(req, reply, 'assign_assistant', back);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const to = String((req.body as { assistant?: string } | undefined)?.assistant ?? '');
    const r = await handToAssistant(deps.db,
      { businessId: bid.value, conversationId: cid, assistantId: to, actor: personOf(s).id });
    return r.outcome === 'changed' || r.outcome === 'same'
      ? flashTo(reply, back, `conv.assistant.flash.${r.outcome}` as MessageKey, { who: r.name })
      : flashTo(reply, back, 'people.flash.failed');
  });

  app.post('/app/inbox/:conversationId/reply', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const body = (req.body ?? {}) as { text?: string; takeover?: unknown; handback?: unknown };
    const text = String(body.text ?? '');
    // M20.4 (F-09) — the M21 rehearsal accepted a reply after the owner had
    // stopped messaging and told her "等着发出去" (waiting to send). The gate
    // then correctly canceled it and nothing said so. Ask the SAME facts the
    // gate reads before accepting, so the answer she gets is the true one.
    const { verdict, reopening } = await ownerSendWindow(bid.value, cid);
    if (verdict !== 'ok') {
      // CC-24 — refused before it was queued: the reply waits in the box.
      await withTenantTx(deps.db, bid.value, (tx) => keepUnsentReply(tx, bid.value, cid, text));
      return flashTo(reply, conversationUrl(cid), `inbox.blocked.${verdict}` as MessageKey);
    }
    // Jury fix C5 (DESK-2) — the box under the assistant's bar, or on a conversation that waits for a person, takes it
    // over as it sends: only once the send window said yes, and only with words to send. Already held, nothing changes.
    if (body.takeover === '1' && text.trim() !== '') {
      const taken = await takeOver({ db: deps.db, now: () => new Date() }, { businessId: bid.value, conversationId: cid, actor: personOf(s).id });
      if (taken.outcome !== 'taken_over' && taken.outcome !== 'invalid_state') {
        await withTenantTx(deps.db, bid.value, (tx) => keepUnsentReply(tx, bid.value, cid, text));
        return takeoverFlash(reply, cid, taken.outcome);
      }
    }
    const r = await ownerReply(
      { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}) },
      { businessId: bid.value, conversationId: cid, text, actor: personOf(s).id },
    );
    await withTenantTx(deps.db, bid.value, (tx) => (r.outcome === 'sent'
      ? clearUnsentReply(tx, bid.value, cid)
      : keepUnsentReply(tx, bid.value, cid, text)));
    // Jury fix C5 — "Hand back after this reply": once the reply is queued, the conversation goes back to the assistant.
    // A refusal (the assistant is stopped, the allowance is used…) says why it stays, in its own words.
    if (r.outcome === 'sent' && body.handback === '1') {
      const back = await resumeAi({ db: deps.db, now: () => new Date() }, { businessId: bid.value, conversationId: cid, actor: personOf(s).id });
      if (back.outcome !== 'resumed') return takeoverFlash(reply, cid, back.outcome);
      if (!reopening && messagingEnabled) return flashTo(reply, conversationUrl(cid), 'takeover.flash.sentBack');
    }
    // WA-S — it goes as the reopening template; her words come back to the box.
    if (r.outcome === 'sent' && reopening) return flashTo(reply, conversationUrl(cid), 'inbox.flash.reopening');
    return takeoverFlash(reply, cid, r.outcome);
  });

  /**
   * S1 (Phase 5, item 18) — A SAVED REPLY PUT IN THE BOX. The reply form's second button: what is typed comes with it,
   * and the saved words (the buyer's language where the reply has them) go after it, kept in the box as CC-24 keeps a
   * reply (`owner_unsent_reply`). NOTHING IS SENT: the person reads, edits and sends with the box's own button, by the
   * one way an owner's reply goes — the send window, the allowlist, a stop, a frozen workspace all apply there.
   */
  app.post('/app/inbox/:conversationId/saved-reply', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const body = (req.body ?? {}) as { text?: unknown; saved?: unknown };
    const typed = typeof body.text === 'string' ? body.text.slice(0, 4000) : '';
    const done = await withTenantTx(deps.db, bid.value, async (tx) => {
      const saved = await savedReplyOf(tx, bid.value, typeof body.saved === 'string' ? body.saved : '');
      if (!saved || saved.archived) return false;
      const words = savedReplyFor(saved.texts, await buyerLanguageOf(tx, bid.value, cid), localeOf(req));
      if (!words) return false;
      const there = (await sql<{ n: number }>`select count(*)::int as n from conversations where business_id = ${bid.value}::uuid and id = ${cid}::uuid`.execute(tx)).rows[0]!.n > 0;
      if (!there) return false;
      await keepUnsentReply(tx, bid.value, cid, boxWithSaved(typed, words.text));
      return true;
    });
    return flashTo(reply, conversationUrl(cid), done ? 'savedReplies.flash.inserted' : 'savedReplies.flash.notInserted');
  });

  /**
   * Block 3 PR 4 — "SUGGEST A REPLY": the reply form's second button, or the Copilot panel's tap (JSON). The words the
   * assistant would write now, every guard on them, go in the box after what was typed, kept as CC-24 keeps a reply —
   * or, for the panel, come back as JSON with nothing written. NOTHING IS SENT: the person reads, changes and sends with
   * the box's own button, by the one way an owner's reply goes (src/pipeline/suggestReply.ts). Owner and staff.
   */
  app.post('/app/conversations/:conversationId/copilot/suggest', async (req, reply) => {
    const asJson = String(req.headers.accept ?? '').includes('application/json');
    const json = (code: number, body: unknown) => reply.code(code).header('cache-control', 'no-store').send(body);
    const s = sessionOf(req);
    if (!s || personOf(s).kind === 'accountant') return asJson ? json(401, { ok: false, reason: 'not_signed_in' }) : reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return asJson ? json(404, { ok: false, reason: 'not_found' }) : reply.redirect('/app/inbox');
    const r: Suggestion = deps.suggestReply ? await deps.suggestReply(s.businessId, cid) : { ok: false, reason: 'unavailable' };
    if (asJson) return r.ok ? json(200, { ok: true, text: r.text }) : json(r.reason === 'not_found' ? 404 : 409, { ok: false, reason: r.reason });
    if (!r.ok) return r.reason === 'not_found' ? reply.redirect('/app/inbox') : flashTo(reply, conversationUrl(cid), `copilot.flash.notSuggested.${r.reason}` as MessageKey);
    const typed = typeof (req.body as { text?: unknown } | undefined)?.text === 'string' ? String((req.body as { text: string }).text).slice(0, 4000) : '';
    await withTenantTx(deps.db, bid.value, (tx) => keepUnsentReply(tx, bid.value, cid, boxWithSaved(typed, r.text)));
    return flashTo(reply, conversationUrl(cid), 'copilot.flash.suggested');
  });

  /**
   * H4 (jury fix, DESK-7) — THE REPLY BOX'S TOOLS: the words typed made warmer, shorter or more formal, put into the
   * customer's language, or written out from a few words. Copilot's work, held to Copilot's allowance and on its ledger.
   * The new words go back in the box (kept as CC-24 keeps a reply) only if they carry exactly the figures, currencies and
   * links typed (src/advisor/rewrite.ts); otherwise the box keeps what was typed. NOTHING IS SENT. Owner and staff.
   */
  app.post('/app/conversations/:conversationId/copilot/rewrite', async (req, reply) => {
    const s = sessionOf(req);
    if (!s || personOf(s).kind === 'accountant') return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const body = req.body as { text?: unknown; action?: unknown } | undefined;
    const typed = typeof body?.text === 'string' ? body.text.slice(0, 4000) : '';
    const action = REWRITE_ACTIONS.find((a) => a === body?.action) ?? null;
    const back = conversationUrl(cid);
    const there = await withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ n: number }>`
      select count(*)::int as n from conversations where id = ${cid}::uuid and business_id = ${bid.value}::uuid`.execute(tx)).rows[0]!.n > 0);
    if (!there) return reply.redirect('/app/inbox');
    const keep = (text: string) => withTenantTx(deps.db, bid.value, (tx) => keepUnsentReply(tx, bid.value, cid, text));
    if (!typed.trim() || !action) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.empty'); }
    if (!deps.replyRewriter) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.failed'); }
    const read = await withTenantTx(deps.db, bid.value, async (tx) => ({
      used: (await copilotAllowanceOf(tx)).used,
      said: (await sql<{ text: string | null }>`select coalesce(transcription, text_content) as text from messages
        where conversation_id = ${cid}::uuid and direction = 'inbound' order by sent_at desc, id desc limit 5`.execute(tx)).rows
        .map((r) => (r.text ?? '').trim()).filter(Boolean),
      // The language an earlier analysis recorded for this customer: Latin script is read only with it (rule 65).
      known: (await sql<{ l: string | null }>`select cl.preferred_language as l from conversations c join clients cl on cl.id = c.client_id
        where c.id = ${cid}::uuid`.execute(tx)).rows[0]?.l ?? null,
    }));
    if (read.used) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.allowance'); }
    let language: string | null = null;
    if (action === 'translate') {
      const code = gateLanguage(read.said, read.known);
      language = /^[a-z]{2,3}$/.test(code) && code !== 'und' ? new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? null : null;
      if (!language) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.language'); }
    }
    const done = await deps.replyRewriter.rewrite({ text: typed, action, language, customerWrote: read.said[0] ?? null }).catch(() => null);
    if (done) await recordSpendAlone(deps.db, s.businessId, { llmCalls: 1, ...done.usage }, { turn: false, copilot: true });
    if (!done) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.failed'); }
    if (!checkRewrite(typed, done.text, action).ok) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.refused'); }
    await keep(done.text.slice(0, 4000));
    return flashTo(reply, back, 'copilot.flash.rewrite.done');
  });

  /**
   * S2 (Phase 5, item 19; 0196) — LABELS ON BUYERS, put on and taken off from the buyer's panel, kept on their own page
   * (renamed, archived, in use again). Owner and staff; the accountant never reaches a page outside the books, and the
   * database refuses them these rows. Back to the conversation the panel was beside.
   */
  const labelBack = (req: FastifyRequest): string => {
    const body = req.body as { back?: unknown; record?: unknown } | undefined;
    const b = body?.back;
    // The owner, 2026-11-29: labels are put on from the customer's own page now, and the form comes back to that page with
    // the way back it had (the conversation it was opened from, the list's filters). The customer is the URL's, never the body's.
    if (body?.record !== undefined) {
      const id = (req.params as { clientId?: string }).clientId ?? '';
      if (!UUID.test(id)) return '/app/inbox';
      const f = req.body as { opened?: unknown; conversation?: unknown; from?: unknown };
      const q = new URLSearchParams();
      if (typeof f.opened === 'string' && UUID.test(f.opened)) q.set('opened', f.opened);
      if (typeof f.conversation === 'string' && UUID.test(f.conversation)) q.set('conversation', f.conversation);
      if (typeof f.from === 'string') q.set('from', customerReturnHref(f.from));
      return `/app/customers/${encodeURIComponent(id)}${q.size ? `?${q}` : ''}#labels`;
    }
    return typeof b === 'string' && UUID.test(b) ? `${conversationUrl(b).replace(/#.*$/, '')}#labels` : '/app/inbox';
  };
  app.post('/app/buyers/:clientId/labels', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/inbox');
    const locale = localeOf(req);
    const out = await withTenantTx(deps.db, bid.value, (tx) => putLabel(tx, bid.value, (req.params as { clientId: string }).clientId,
      (req.body as { name?: unknown } | undefined)?.name, personOf(s).id));
    if (out.kind === 'refused') return flashTo(reply, labelBack(req), 'labels.flash.refused', { why: t(locale, `labels.refused.${out.reason}` as MessageKey) });
    return flashTo(reply, labelBack(req), out.kind === 'put' ? 'labels.flash.put' : 'labels.flash.already', { name: out.name });
  });
  app.post('/app/buyers/:clientId/labels/:labelId/off', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/inbox');
    const { clientId, labelId } = req.params as { clientId: string; labelId: string };
    const done = await withTenantTx(deps.db, bid.value, (tx) => takeOffLabel(tx, bid.value, clientId, labelId, personOf(s).id));
    return flashTo(reply, labelBack(req), done ? 'labels.flash.off' : 'labels.flash.notOn');
  });
  /**
   * S6 (Phase 5, item 20; 0202) — HOW DID WE DO? The page under Buyers; the switch is the owner's: it lets the assistant
   * write to buyers on its own, which is going live (rule 11).
   */
  app.get('/app/customers/feedback', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const locale = localeOf(req);
    const now = new Date();
    const [facts, answers] = await withTenantTx(deps.db, bid.value, async (tx) => [await surveyFacts(tx, bid.value, now), await latestSurveyAnswers(tx, bid.value)] as const);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'surveys.title'), active: 'customers',
      bodyHtml: customerArea(`${flashBanner(takeFlash(req, reply))}${renderSurveys(locale, facts, answers, personOf(s), now)}`, locale, 'feedback') }));
  });
  app.post('/app/surveys', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', '/app/surveys'); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/surveys');
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    await withTenantTx(deps.db, bid.value, (tx) => setSurveysOn(tx, bid.value, on));
    return flashTo(reply, '/app/surveys', on ? 'surveys.flash.on' : 'surveys.flash.off');
  });
  // Jury fix K4 (0260) — the after-close switch: the owner's, like the order's (rule 11).
  app.post('/app/surveys/after-close', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', '/app/surveys'); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/surveys');
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    await withTenantTx(deps.db, bid.value, (tx) => setSurveysAfterClose(tx, bid.value, on));
    return flashTo(reply, '/app/surveys', on ? 'surveys.flash.closedOn' : 'surveys.flash.closedOff');
  });
  app.get('/app/customers/labels', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const locale = localeOf(req);
    const rows = await withTenantTx(deps.db, bid.value, (tx) => listLabels(tx, bid.value, { archived: true }));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'labels.pageTitle'), active: 'customers',
      bodyHtml: customerArea(`${flashBanner(takeFlash(req, reply))}${renderLabels(locale, rows)}`, locale, 'labels') }));
  });
  app.post('/app/labels/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const out = await withTenantTx(deps.db, bid.value, (tx) => renameLabel(tx, bid.value, (req.params as { id: string }).id,
      (req.body as { name?: unknown } | undefined)?.name));
    if (out.kind === 'refused' && out.reason === 'not_found') return reply.callNotFound();
    return out.kind === 'renamed' ? flashTo(reply, '/app/labels', 'labels.flash.renamed')
      : flashTo(reply, '/app/labels', 'labels.flash.refused', { why: t(localeOf(req), `labels.refused.${out.reason}` as MessageKey) });
  });
  for (const [path, archived] of [['archive', true], ['restore', false]] as const) {
    app.post(`/app/labels/:id/${path}`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
      const done = await withTenantTx(deps.db, bid.value, (tx) => setLabelArchived(tx, bid.value, (req.params as { id: string }).id, personOf(s).id, archived));
      return flashTo(reply, '/app/labels', done ? (archived ? 'labels.flash.archived' : 'labels.flash.restored') : 'labels.flash.notRestored');
    });
  }

  /**
   * S1 — THE SAVED REPLIES, kept by whoever answers buyers (owner and staff; the accountant never reaches a page
   * outside the books, and the database refuses them these rows, 0195).
   */
  const savedForm = (req: FastifyRequest) => {
    const f = (req.body ?? {}) as Record<string, unknown>;
    const text = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).slice(0, 4000) : '');
    return { title: text('title').slice(0, 200), texts: savedReplyTexts(Object.fromEntries(SAVED_REPLY_LANGUAGES.map((l) => [l, text(`text_${l}`)]))) };
  };
  const savedWhy = (locale: Locale, reason: string) => t(locale, `savedReplies.refused.${reason}` as MessageKey);
  app.get('/app/inbox/replies', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const locale = localeOf(req);
    const rows = await withTenantTx(deps.db, bid.value, (tx) => listSavedReplies(tx, bid.value, { archived: true }));
    const query = req.query as { q?: unknown; new?: unknown };
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'savedReplies.title'), active: 'inbox',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderSavedReplies(locale, rows, { query: typeof query.q === 'string' ? query.q : '', create: query.new === '1' })}` }));
  });
  app.post('/app/replies', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const f = savedForm(req);
    const out = await withTenantTx(deps.db, bid.value, (tx) => addSavedReply(tx, bid.value, personOf(s).id, f.title, f.texts));
    return out.kind === 'added' ? flashTo(reply, '/app/replies', 'savedReplies.flash.added')
      : flashTo(reply, '/app/replies?new=1#new-reply', 'savedReplies.flash.refused', { why: savedWhy(localeOf(req), out.reason) });
  });
  app.get('/app/inbox/replies/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const locale = localeOf(req);
    const row = await withTenantTx(deps.db, bid.value, (tx) => savedReplyOf(tx, bid.value, (req.params as { id: string }).id));
    if (!row) return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: row.title, active: 'inbox',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderSavedReply(locale, row)}` }));
  });
  app.post('/app/replies/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const f = savedForm(req);
    const out = await withTenantTx(deps.db, bid.value, (tx) => updateSavedReply(tx, bid.value, id, personOf(s).id, f.title, f.texts));
    if (out.kind === 'refused' && out.reason === 'not_found') return reply.callNotFound();
    return out.kind === 'saved' ? flashTo(reply, `/app/replies/${id}`, 'savedReplies.flash.saved')
      : flashTo(reply, `/app/replies/${id}`, 'savedReplies.flash.refused', { why: savedWhy(localeOf(req), out.reason) });
  });
  for (const [path, archived] of [['archive', true], ['restore', false]] as const) {
    app.post(`/app/replies/:id/${path}`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
      const id = (req.params as { id: string }).id;
      const done = await withTenantTx(deps.db, bid.value, (tx) => setSavedReplyArchived(tx, bid.value, id, personOf(s).id, archived));
      return flashTo(reply, `/app/replies/${id}`, done ? (archived ? 'savedReplies.flash.archived' : 'savedReplies.flash.restored') : 'savedReplies.flash.notRestored');
    });
  }

  /**
   * 0226 — the invoice, sent from wherever the owner pressed: the window is asked first (`ownerSendWindow`, as for a
   * photo: a closed window is a refusal the owner reads at once, and the reopening template carries no document), then
   * the one path (outbound/invoiceSend.ts). The flash key for what happened.
   */
  const sendInvoiceFrom = async (bid: BusinessId, invoiceId: string, actor: string, via?: 'chat' | 'email'): Promise<MessageKey> => {
    const cid = via === 'email' ? null : await invoiceConversation(deps.db, bid, invoiceId);
    if (cid) {
      const { verdict, reopening } = await ownerSendWindow(bid, cid);
      if (verdict !== 'ok') return `inbox.blocked.${verdict}` as MessageKey;
      if (reopening) return 'invoice.flash.window';
    }
    const r = await sendInvoice(
      { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}), publicBaseUrl: deps.publicBaseUrl },
      { businessId: bid, invoiceId, actor, ...(via ? { via } : {}) },
    );
    if (r.outcome === 'queued') return messagingEnabled ? (r.carried === 'pdf' ? 'invoice.flash.sentPdf' : 'invoice.flash.sentLink') : 'inbox.flash.sentNotLive';
    if (r.outcome === 'no_email') return 'booksSend.flash.noEmail';
    return `invoice.flash.${r.outcome}` as MessageKey;
  };
  app.post('/app/inbox/:conversationId/invoice/send', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    if (!booksMay(personOf(s), 'post')) return flashTo(reply, conversationUrl(cid), 'invoice.flash.ownerOnly');
    const invoiceId = String((req.body as { invoice?: string } | undefined)?.invoice ?? '');
    // Only an invoice whose order is THIS conversation's goes from this page.
    if (!UUID.test(invoiceId) || (await invoiceConversation(deps.db, bid.value, invoiceId)) !== cid) return flashTo(reply, conversationUrl(cid), 'invoice.flash.not_found');
    return flashTo(reply, conversationUrl(cid), await sendInvoiceFrom(bid.value, invoiceId, personOf(s).id));
  });

  /**
   * Phase 2d (0152) — the owner sends a product's photo in the conversation they hold: the same checks as their
   * words (`ownerSendWindow`), and inside WhatsApp's 24 hours only — the reopening template carries no picture.
   */
  app.post('/app/inbox/:conversationId/photo', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const productId = String((req.body as { product?: string } | undefined)?.product ?? '');
    const { verdict, reopening } = await ownerSendWindow(bid.value, cid);
    if (verdict !== 'ok') return flashTo(reply, conversationUrl(cid), `inbox.blocked.${verdict}` as MessageKey);
    if (reopening) return flashTo(reply, conversationUrl(cid), 'photo.flash.window');
    const r = await ownerPhoto(
      { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}) },
      { businessId: bid.value, conversationId: cid, productId, actor: personOf(s).id, publicBaseUrl: deps.publicBaseUrl },
    );
    if (r.outcome === 'sent') return flashTo(reply, conversationUrl(cid), messagingEnabled ? 'photo.flash.sent' : 'inbox.flash.sentNotLive');
    if (r.outcome === 'no_photo' || r.outcome === 'no_address' || r.outcome === 'photo_unsupported') {
      return flashTo(reply, conversationUrl(cid), `photo.flash.${r.outcome}` as MessageKey);
    }
    return takeoverFlash(reply, cid, r.outcome);
  });

  /**
   * 0247 — the person holding the conversation sends a file of their own (`/attach`: a picture, a PDF) or a voice
   * message they recorded (`/voice`): the same checks as their words (`ownerSendWindow`), and inside WhatsApp's 24
   * hours only — the reopening template carries no file. One file, read whole; what it is comes from its own bytes.
   */
  const sendOwnFile = (as: 'file' | 'voice') => async (req: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const back = conversationUrl(cid);
    let bytes: Buffer | null = null;
    let filename: string | null = null;
    try {
      for await (const part of req.parts({ limits: { files: 1, parts: 2 } })) {
        if (part.type === 'file') {
          const got = await part.toBuffer();
          if (part.fieldname === 'file') { bytes = got; filename = part.filename ?? null; }
        }
      }
    } catch (err) {
      const code = (err as { code?: unknown } | null)?.code;
      return flashTo(reply, back, code === 'FST_REQ_FILE_TOO_LARGE' ? 'attach.flash.too_large' : 'attach.flash.failed');
    }
    if (!bytes || bytes.length === 0) return flashTo(reply, back, 'attach.flash.empty');
    const { verdict, reopening } = await ownerSendWindow(bid.value, cid);
    if (verdict !== 'ok') return flashTo(reply, back, `inbox.blocked.${verdict}` as MessageKey);
    if (reopening) return flashTo(reply, back, 'attach.flash.window');
    const r = await ownerFile(
      { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}) },
      { businessId: bid.value, conversationId: cid, bytes, filename, as, actor: personOf(s).id, publicBaseUrl: deps.publicBaseUrl },
    );
    if (r.outcome === 'sent') return flashTo(reply, back, !messagingEnabled ? 'inbox.flash.sentNotLive' : as === 'voice' ? 'attach.flash.voiceSent' : 'attach.flash.sent');
    if (r.outcome === 'empty' || r.outcome === 'too_large' || r.outcome === 'not_a_file' || r.outcome === 'not_a_voice' || r.outcome === 'voice_format'
      || r.outcome === 'file_unsupported' || r.outcome === 'no_address') {
      return flashTo(reply, back, `attach.flash.${r.outcome}` as MessageKey);
    }
    return takeoverFlash(reply, cid, r.outcome);
  };
  app.post('/app/inbox/:conversationId/attach', sendOwnFile('file'));
  app.post('/app/inbox/:conversationId/voice', sendOwnFile('voice'));

  /**
   * Part B (5.3) — the OWNER sends one product of their linked WhatsApp catalogue as a product card: the same checks
   * as their words (`ownerSendWindow`), inside the customer's 24 hours only — the reopening template carries no card.
   * Through the one writer; the worker checks the item again before anything leaves.
   */
  app.post('/app/inbox/:conversationId/product-card', async (req, reply) => {
    const cid = (req.params as { conversationId: string }).conversationId;
    const s = await ownerOnly(req, reply, 'price_rules', UUID.test(cid) ? conversationUrl(cid) : '/app/inbox');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const productId = String((req.body as { product?: string } | undefined)?.product ?? '');
    const { verdict, reopening } = await ownerSendWindow(bid.value, cid);
    if (verdict !== 'ok') return flashTo(reply, conversationUrl(cid), `inbox.blocked.${verdict}` as MessageKey);
    if (reopening) return flashTo(reply, conversationUrl(cid), 'card.flash.window');
    const r = await ownerProductCard(
      { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}) },
      { businessId: bid.value, conversationId: cid, productId, actor: personOf(s).id },
    );
    if (r.outcome === 'sent') return flashTo(reply, conversationUrl(cid), messagingEnabled ? 'card.flash.sent' : 'inbox.flash.sentNotLive');
    if (r.outcome === 'not_sendable' || r.outcome === 'card_unsupported') return flashTo(reply, conversationUrl(cid), `card.flash.${r.outcome}` as MessageKey);
    return takeoverFlash(reply, cid, r.outcome);
  });

  /**
   * M34 — the owner corrects what was heard.
   *
   * ARCHIVE, NEVER ERASE. `transcription` keeps the machine's original reading
   * untouched; `text_content` takes the owner's words, so everything downstream
   * (the timeline, a future turn, an export) reads what she said was said. The
   * audit row carries both, so a correction reads as a correction rather than
   * as a message that was always that way.
   *
   * NOT A SECOND TRANSCRIBER. This writes down a human's testimony about what a
   * human said; it makes no claim of its own and re-runs nothing.
   */
  /**
   * G13 — PLAY THE NOTE. Session-gated (staff too: whoever holds the
   * conversation needs to hear it), tenant-scoped, and streamed rather than
   * stored: the bytes are fetched from the provider at the moment she presses
   * play, with her own channel credential, and never written down here.
   */
  app.get('/app/inbox/:conversationId/voice/:messageId', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const { conversationId: cid, messageId } = req.params as { conversationId: string; messageId: string };
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const expired = () => reply.code(404).type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .send(page(req, {
        title: t(localeOf(req), 'nav.inbox'), active: 'inbox',
        bodyHtml: `<div class="block"><p class="muted">${esc(t(localeOf(req), 'voice.expired'))}</p>`
          + `${back(conversationUrl(cid), t(localeOf(req), 'inbox.detail.back'))}</div>`,
      }));

    // The id comes from the ROW, never from the URL: a media id in a query
    // string would let anyone signed in fetch any file the token names.
    const media = await withTenantTx(deps.db, bid.value, (tx) => sql<{ media: string | null }>`
      select provider_media_id as media from messages
       where id = ${messageId}::uuid and conversation_id = ${cid}::uuid
         and direction = 'inbound' and input_type in ('voice', 'voice_transcribed')
       limit 1
    `.execute(tx).then((r) => r.rows[0]?.media ?? null));
    const audioFetcher = (deps.audioFor ? await deps.audioFor(s.businessId).catch(() => undefined) : undefined) ?? deps.audio;
    if (!media || !audioFetcher) return expired();

    const got = await audioFetcher(media);
    if (!got.ok) return expired();
    return reply
      .header('content-type', got.mediaType)
      .header('cache-control', 'private, no-store')
      .header('content-disposition', 'inline')
      .send(Buffer.from(got.base64, 'base64'));
  });

  /**
   * G13 — ANSWER WHAT SHE TYPED. Her words go through the ordinary turn in the
   * worker (the models live there), so nothing here skips a guard or a rule.
   */
  app.post('/app/inbox/:conversationId/answer-now', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const messageId = String((req.body as { messageId?: string } | undefined)?.messageId ?? '');
    const bid = parseBusinessId(s.businessId);
    const back0 = conversationUrl(cid);
    if (!bid.ok || !messageId || !deps.kickAnswer) return reply.redirect(back0);

    const said = await withTenantTx(deps.db, bid.value, (tx) => sql<{ text: string | null }>`
      select text_content as text from messages
       where id = ${messageId}::uuid and conversation_id = ${cid}::uuid
         and direction = 'inbound' and input_type in ('voice', 'voice_transcribed')
       limit 1
    `.execute(tx).then((r) => r.rows[0]?.text ?? null));
    if (!said || !said.trim()) return reply.redirect(back0);

    /**
     * A note she could not hear put a PERSON in charge of this conversation
     * (G2c), and a person in charge is the one rule that keeps the employee
     * quiet. Asking for an answer is handing it back to her — the existing
     * `resumeAi`, which also soft-resolves the signal that flagged it, so the
     * turn does not immediately hand it over again. Already hers to answer?
     * `resumeAi` says invalid_state and nothing changes.
     */
    const handedBack = await resumeAi({ db: deps.db, now: () => new Date() },
      { businessId: bid.value, conversationId: cid, actor: personOf(s).id });
    // 0070 — stopped: nothing asks the assistant for an answer, and the
    // conversation stays with its person, on "Needs you".
    if (handedBack.outcome === 'assistant_stopped' || handedBack.outcome === 'assistant_silenced' || handedBack.outcome === 'allowance_used' || handedBack.outcome === 'billing_lapsed' || handedBack.outcome === 'billing_trial_over') {
      return flashTo(reply, back0, `takeover.flash.${handedBack.outcome}`);
    }
    await deps.kickAnswer(s.businessId, cid, `${messageId}:answer`, said);
    return flashTo(reply, `${back0}`, 'voice.flash.answering');
  });

  app.post('/app/inbox/:conversationId/heard', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const body = req.body as { messageId?: string; heard?: string } | undefined;
    const messageId = String(body?.messageId ?? '');
    const heard = String(body?.heard ?? '').trim();
    const back = conversationUrl(cid);
    if (!messageId || !heard) return reply.redirect(back);

    const corrected = await withTenantTx(deps.db, bid.value, async (tx) => {
      // G2a — ONLY A BUYER'S VOICE NOTE. This route used to accept any message
      // id in the conversation, so a crafted post could rewrite her own reply or
      // a typed buyer message and relabel it as something the buyer SAID.
      //
      // The ORIGINAL is whatever `transcription` already holds — set on first
      // correction, left alone on every later one, so the machine's reading
      // survives however many times the owner refines her own.
      const before = (await sql<{ text_content: string | null; transcription: string | null }>`
        select text_content, transcription from messages
         where id = ${messageId}::uuid and conversation_id = ${cid}::uuid
           and direction = 'inbound' and input_type in ('voice', 'voice_transcribed')
         limit 1
      `.execute(tx)).rows[0];
      if (!before) return false;
      // An UNHEARD note has no machine reading at all. Recording that reading as
      // the empty string — rather than leaving it null — is what lets the page
      // label her words "Corrected by you" instead of "Heard as": null would
      // claim the machine heard exactly what she typed.
      await sql`
        update messages
           set text_content = ${heard},
               transcription = coalesce(transcription, ${before.text_content ?? ''}),
               input_type = 'voice_transcribed'
         where id = ${messageId}::uuid and conversation_id = ${cid}::uuid
           and direction = 'inbound' and input_type in ('voice', 'voice_transcribed')
      `.execute(tx);
      // `channel_audit` has `channel_id` (nullable) and a NOT NULL `actor`
      // (migration 0011). The insert that named a `channel` column failed on
      // every call and rolled the correction back with it.
      await sql`
        insert into channel_audit (business_id, action, actor, detail)
        values (${bid.value}, 'transcript_corrected', ${personOf(s).id},
                ${JSON.stringify({
                  conversationId: cid, messageId,
                  before: before.transcription ?? before.text_content ?? '', after: heard,
                })}::jsonb)
      `.execute(tx);
      return true;
    });
    if (!corrected) return reply.redirect(back);
    return flashTo(reply, `${back}`, 'voice.flash.corrected');
  });

  app.post('/app/inbox/:conversationId/resume', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const r = await resumeAi({ db: deps.db, now: () => new Date() }, { businessId: bid.value, conversationId: cid, actor: personOf(s).id });
    return takeoverFlash(reply, cid, r.outcome);
  });

  // ── M9.4 Channel Center: connection state over the existing channel layer ──
  // Two questions that were one until 2026-09-17. `whatsappConfigured` is about
  // the NUMBER: its lifecycle, activation, the Connect button, the test action.
  // `messagingEnabled` is about the WORKER: whether anything queued from these
  // pages leaves. A social-only installation answers no to the first and yes to
  // the second; one flag for both told her messaging was off while buyers were
  // writing to her Page.
  const whatsappConfigured = deps.provider !== 'disabled';
  const messagingEnabled = deps.messagingEnabled ?? whatsappConfigured;
  const guide = (s: OwnerSession, locale: Locale, more: { kept?: string; invalid?: boolean; flash?: Flash | null } = {}) =>
    renderConnectGuide(locale, {
      viewer: personOf(s), canAsk: !!deps.systemMail, contact: deps.legalContact ?? null, ...more,
    });
  // Phase 9 — the tab says the page's own name, like its heading.
  app.get('/app/settings/channels/whatsapp/connect', authed('channels', (s, req, locale, reply) => ({
    title: t(locale, 'channel.connect.title'), bodyHtml: guide(s, locale, { flash: takeFlash(req, reply) }) })));
  // Phase 9 — the guide's first step: the number goes to Nomi's team.
  app.post('/app/channels/whatsapp/ask', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', '/app/channels/whatsapp/connect');
    if (!s) return reply;
    const raw = String((req.body as { number?: unknown } | undefined)?.number ?? '').slice(0, 32);
    const number = normalizePhone(raw);
    if (!number) {
      return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
        title: t(localeOf(req), 'channel.connect.title'), active: 'channels', bodyHtml: guide(s, localeOf(req), { kept: raw, invalid: true }) }));
    }
    const r = deps.systemMail
      ? await notifyOperatorOfWhatsAppNumber({ db: deps.db, mail: deps.systemMail }, deps.businessId, s.businessId, number)
        .catch(() => 'failed' as const)
      : 'skipped' as const;
    return flashTo(reply, '/app/channels/whatsapp/connect',
      r === 'sent' ? 'channel.connect.flash.sent' : 'channel.connect.flash.failed');
  });

  const channelAction = (path: string, run: (businessId: string, actor: string) => Promise<import('./channels.js').ChannelActionResult>) =>
    app.post(path, async (req, reply) => {
      // Phase 4 — the number's lifecycle is the owner's, like connecting it:
      // a disconnect stops buyers' messages, a test writes to a real phone.
      const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp'));
      if (!s) return reply;
      const r = await run(s.businessId, personOf(s).id);
      return flashTo(reply, channelScreenHref('whatsapp'), channelFlash(r.code));
    });
  // G3 — connect the number the HOST is configured with. Owner-only under the
  // same decision as activation: it is the step that lets buyers' messages in.
  // The number is never read from the form.
  /**
   * C9 — connect the Page or the Instagram account buyers write to. Owner-only,
   * on the same list as activating messaging: it decides whose conversations
   * land in this factory's inbox. The account comes from the host's settings,
   * never from the form.
   */
  /**
   * The installation's own WhatsApp number, Page and Instagram account, set in the host's settings, are the
   * installation's own workspace's. Any other workspace connects its own (Embedded Signup, the Meta login) and is
   * neither offered these nor able to claim them. Before the IDOR audit (2026-10-08), any workspace's owner could
   * press Connect on them, and that number's or Page's customers would then have reached that workspace.
   */
  const hostChannels = (businessId: string) => hostChannelsFor(businessId, deps.businessId,
    { number: deps.connectableNumber ?? null, instagram: deps.instagramAccountId ?? null, messenger: deps.messengerPageId ?? null });
  for (const kind of ['instagram', 'messenger'] as const) {
    app.post(`/app/channels/${kind}/connect`, async (req, reply) => {
      const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('meta'));
      if (!s) return reply;
      // G7 / KS6 — the same one question as the other connect routes (found 2026-10-01: this one never asked).
      const refused = await connectionRefusal(s.businessId);
      if (refused) return flashTo(reply, CHANNELS_HOME, refused);
      const configured = hostChannels(s.businessId)[kind];
      const r = await connectMetaChannel(deps.db, s.businessId, kind, configured ?? null, personOf(s).id);
      facts.evict(s.businessId);   // Phase 4b — any connected channel completes the setup step
      const key = r.code === 'connected' ? 'reach.inbound.flash.connected'
        : r.code === 'already_connected' ? 'reach.inbound.flash.already'
        : r.code === 'account_taken' ? 'reach.inbound.flash.taken'
        : r.code === 'not_configured' ? 'reach.inbound.flash.notConfigured'
        : 'channel.flash.failed';
      return flashTo(reply, channelScreenHref('meta'), key as MessageKey);
    });
  }

  app.post('/app/channels/whatsapp/connect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp'));
    if (!s) return reply;
    // G7 — the operator stopped new connections; KS6 — or the first one waits for approval.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    const r = await connectConfiguredNumber(deps.db, s.businessId, personOf(s).id, hostChannels(s.businessId).number);
    facts.evict(s.businessId);   // D — a channel connected is a setup step done
    return flashTo(reply, channelScreenHref('whatsapp'), channelFlash(r.code));
  });
  channelAction('/app/channels/whatsapp/disconnect', (b, actor) => disconnectChannel(deps.db, b, actor));
  // 4.1 fix D3 — reconnecting writes the channel's `connected_at` again, so it asks the one connection question too.
  app.post('/app/channels/whatsapp/reconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp'));
    if (!s) return reply;
    const refused = await connectionRefusal(s.businessId);
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    const r = await reconnectChannel(deps.db, s.businessId, personOf(s).id);
    return flashTo(reply, channelScreenHref('whatsapp'), channelFlash(r.code));
  });
  channelAction('/app/channels/whatsapp/test', (b, actor) => testChannel(deps.db, b, actor, whatsappConfigured));

  /**
   * KS6 (0115) — the owner asks the operator to look at the business before
   * its first channel connects, naming where it can be seen. Once: a second
   * ask changes nothing. The operator hears at once, by the installation's own
   * mail; the decision comes back to the owner by e-mail (the five-minute sweep).
   */
  app.post('/app/channels/approval', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', CHANNELS_HOME);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return flashTo(reply, CHANNELS_HOME, 'approval.flash.failed');
    const raw = (req.body as { page?: unknown } | undefined)?.page;
    const page = whereSeenFrom(typeof raw === 'string' ? raw : '');
    if (!page) return flashTo(reply, `${CHANNELS_HOME}#approval`, 'approval.flash.bad_page');
    const r = await withTenantTx(deps.db, bid.value, async (tx) =>
      (await approvalState(tx, bid.value)).needed ? askApproval(tx, page, personOf(s).name) : 'not_needed' as const)
      .catch(() => null);
    if (r === null) return flashTo(reply, CHANNELS_HOME, 'approval.flash.failed');
    if (r === 'asked' && deps.systemMail) {
      void notifyOperatorOfConnectionAsk({ db: deps.db, mail: deps.systemMail }, deps.businessId, s.businessId).catch(() => undefined);
    }
    return flashTo(reply, `${CHANNELS_HOME}#approval`, r === 'asked' ? 'approval.flash.asked' : r === 'not_needed' ? 'approval.flash.not_needed' : 'approval.flash.already');
  });

  // P3 follow-up: owner alert destination (minimal action, validated + audited).
  app.post('/app/settings/owner-phone', async (req, reply) => {
    // Phase 4 — where the owner's own alerts go is the owner's to change.
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('alerts'));
    if (!s) return reply;
    const phone = String((req.body as { phone?: string } | undefined)?.phone ?? '');
    const r = await saveOwnerPhone(deps.db, s.businessId, phone, personOf(s).id);
    return flashTo(reply, channelScreenHref('alerts'), `settings.flash.${r.code}` as MessageKey);
  });

  /**
   * C9 / C10 — which inbound channels this host can offer, and which she
   * connected. One builder, read by the Channels page and by My business
   * (Phase 4b), so the two can never state a channel differently.
   */
  const inboundLinks = async (businessId: string): Promise<Map<OutreachChannel, InboundLink>> => {
    const linked = await metaLinkStatus(deps.db, businessId);
    // C10 — the login is offered whenever this installation has one; a Page she
    // connected herself is named, and is hers to disconnect.
    const login = deps.metaLogin && deps.publicBaseUrl && deps.credentialKey && deps.metaConnect
      ? { connectHref: '/app/connect/meta/start' } : {};
    const own = linked.account;
    const inboundLink = (kind: 'instagram' | 'messenger', hostConfigured: boolean, connected: boolean): InboundLink => ({
      configured: hostConfigured || 'connectHref' in login, connected, ...login,
      ...(own ? {
        connectedAs: kind === 'instagram' && own.igUsername ? `${own.pageName} · @${own.igUsername}` : own.pageName,
        ...(own.needsAttention ? { needsAttention: true } : {}),
        ...(kind === 'instagram' && !own.hasInstagram ? { noInstagram: true } : {}),
      } : {}),
    });
    // S7 — the chat page: offered where this host serves chat pages, connected while it is on.
    const b = parseBusinessId(businessId);
    const chatOn = b.ok && deps.chatIngest ? (await withTenantTx(deps.db, b.value, (tx) => chatPageKey(tx, b.value))) !== null : false;
    const tgOn = b.ok && deps.telegramBot ? (await withTenantTx(deps.db, b.value, (tx) => telegramCode(tx, b.value))) !== null : false;
    // 0215 — TikTok: offered where this host has the app (and the privacy page names TikTok); hers once connected.
    const tt = b.ok && tiktokReady() ? await withTenantTx(deps.db, b.value, (tx) => liveTikTokAccount(tx, b.value)).catch(() => null) : null;
    return new Map<OutreachChannel, InboundLink>([
      ['tiktok', {
        configured: tiktokReady() !== null, connected: tt !== null,
        ...(tiktokReady() ? { connectHref: '/app/connect/tiktok/start' } : {}),
        ...(tt?.username ? { connectedAs: `@${tt.username}` } : {}),
        ...(tt?.needsAttention ? { needsAttention: true } : {}),
      }],
      ['instagram', inboundLink('instagram', hostChannels(businessId).instagram !== null, linked.instagram)],
      ['messenger', inboundLink('messenger', hostChannels(businessId).messenger !== null, linked.messenger)],
      ['web_chat', { configured: deps.chatIngest !== undefined, connected: chatOn }],
      ['telegram', { configured: deps.telegramBot !== undefined, connected: tgOn }],
    ]);
  };

  /**
   * CH1 — "Your accounts": each step of connecting a Page, read now — Meta's
   * word on the token, the permissions and the subscription
   * (channels/meta/health.ts), our own record of the newest message on each
   * channel. Null where this installation offers no Page to connect. A token
   * Meta says is no longer good is recorded as a send would have found it, so
   * every other page and every send agrees with this one.
   */
  const yourAccountsFor = async (businessId: string): Promise<YourAccounts | null> => {
    const mc = deps.metaConnect;
    if (!mc || !mc.login || !mc.credentialKey) return null;
    const bid = parseBusinessId(businessId);
    if (!bid.ok) return null;
    const { account, newest } = await withTenantTx(deps.db, bid.value, async (tx) => ({
      account: await liveMetaAccount(tx, bid.value), newest: await newestInboundOnMeta(tx, bid.value),
    }));
    const token = account ? metaAccountToken(account, mc.credentialKey) : null;
    const check = account && token
      ? await checkMetaAccount({ pageId: account.pageId, token, login: mc.login, graphVersion: mc.graphVersion, fetchImpl: mc.fetchImpl })
      : null;
    if (account && check?.token === 'invalid' && !account.needsAttention) {
      await withTenantTx(deps.db, bid.value, (tx) => markMetaAccountNeedsAttention(tx, account.id, 'revoked'));
    }
    return {
      page: account?.pageName ?? null,
      instagram: account?.igAccountId ? (account.igUsername ? `@${account.igUsername}` : account.igAccountId) : null,
      check, needsAttention: account?.needsAttention != null || check?.token === 'invalid',
      firstMessage: newest,
    };
  };

  /*
   * Phase 9 (w4-business-assistant-05, -07; w4-whole-15) — the channels are a
   * screen each, under their one home, My business › Where customers reach
   * you. `/app/channels` answers with that home: an old link, a bookmark and
   * the approval e-mail (CONNECTION_APPROVAL_PAGE) all still land.
   */
  app.get('/app/channels', async (req, reply) => {
    if (!sessionOf(req)) return reply.redirect('/login');
    return reply.redirect(CHANNELS_HOME);
  });
  // S7 — the chat page on or off: the owner's, since it lets the assistant answer there (going live, rule 11).
  app.post('/app/channels/chat', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('chat')); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !deps.chatIngest) return reply.redirect(channelScreenHref('chat'));
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    // 4.1 fix D3 — switching the page on connects a channel: the one connection question first. Off is never refused.
    const refused = on ? await connectionRefusal(s.businessId) : null;
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    await withTenantTx(deps.db, bid.value, (tx) => setChatPage(tx, bid.value, on, personOf(s).id));
    facts.evict(s.businessId);
    return flashTo(reply, channelScreenHref('chat'), on ? 'channels.chat.flash.on' : 'channels.chat.flash.off');
  });
  // S7 — Telegram on or off for this business: the owner's, the same way.
  app.post('/app/channels/telegram', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('telegram')); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !deps.telegramBot) return reply.redirect(channelScreenHref('telegram'));
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    // 4.1 fix D3 — Telegram on connects a channel: the one connection question first. Off is never refused.
    const refused = on ? await connectionRefusal(s.businessId) : null;
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    await withTenantTx(deps.db, bid.value, (tx) => setTelegram(tx, bid.value, on, personOf(s).id));
    facts.evict(s.businessId);
    return flashTo(reply, channelScreenHref('telegram'), on ? 'channels.telegram.flash.on' : 'channels.telegram.flash.off');
  });
  /** One channel's page (rule 104: the same page a refused Save is sent back as, with what was typed kept). */
  const channelScreenPage = async (req: FastifyRequest, reply: FastifyReply, s: OwnerSession, screen: ChannelScreen, emailKept?: EmailKept) => {
      const locale = localeOf(req);
      const flash = takeFlash(req, reply);
      const bid = parseBusinessId(s.businessId);
      const loaded = await loadChannels(deps.db, s.businessId, whatsappConfigured, deps.templateState ?? 'none',
        hostChannels(s.businessId).number);
      // WA — her own WhatsApp number, and whether Embedded Signup is offered at all.
      const waOwn = screen === 'whatsapp' && bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => liveWhatsAppAccount(tx, bid.value)).catch(() => null) : null;
      const waTemplates = bid.ok && waOwn ? await withTenantTx(deps.db, bid.value, (tx) => listReopenTemplates(tx, bid.value, waOwn.wabaId)).catch(() => []) : [];
      const data = {
        ...loaded, waSelfServe: waReady() !== null, waTemplates,
        waOwn: waOwn ? { display: waOwn.display, verifiedName: waOwn.verifiedName, nameStatus: waOwn.nameStatus, needsAttention: waOwn.needsAttention !== null } : null,
      };
      // C9 — which inbound channels this host can offer, and which she connected.
      const inbound = await inboundLinks(s.businessId);
      // C6 — the mail accounts, on E-mail's screen.
      const accounts = screen === 'email' && bid.ok ? await loadAccounts(deps.db, bid.value, {
        clients: deps.oauthClients ?? {}, publicBaseUrl: deps.publicBaseUrl ?? null,
        smtpFrom: deps.smtpFrom ?? null, apollo: await keyStatus(prospectDeps(), bid.value),
      }) : null;
      // CH1 — each step of connecting a Page, on Instagram and Messenger's screen.
      const yours = screen === 'meta' ? await yourAccountsFor(s.businessId) : null;
      // S7 — the chat page's address while it is on.
      const chatKey = screen === 'chat' && bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => chatPageKey(tx, bid.value)) : null;
      const tgCode = screen === 'telegram' && bid.ok && deps.telegramBot ? await withTenantTx(deps.db, bid.value, (tx) => telegramCode(tx, bid.value)) : null;
      // the greeting a /start gets, word for word, for whoever signs it (greeting.ts)
      const tgName = screen === 'telegram' && bid.ok ? (await withTenantTx(deps.db, bid.value, (tx) => sql<{ name: string }>`select name from businesses where id = ${bid.value}::uuid`.execute(tx))).rows[0]?.name ?? '' : '';
      const tgGreeting = greetingText((GREETING_LOCALES as readonly string[]).includes(locale) ? locale as GreetingLocale : 'en').split('{business}').join(tgName || '…');
      const liveMark = bid.ok ? await channelsMark(deps.db, bid.value) : null;
      // 0215 — TikTok: the account she connected, read for its screen.
      const tt = screen === 'tiktok' && bid.ok && tiktokReady() ? await withTenantTx(deps.db, bid.value, (tx) => liveTikTokAccount(tx, bid.value)) : null;
      return reply.code(emailKept ? 422 : 200).type('text/html; charset=utf-8').send(page(req, {
        title: channelScreenTitle(locale, screen), active: 'channels',
        bodyHtml: renderChannelScreen(screen, data, locale, flash, personOf(s), {
          ...(accounts ? { accountsHtml: renderAccounts(accounts, locale, personOf(s), inbound, 'mail') } : {}),
          ...(accounts?.mail && !accounts.mail.needsAttention ? { mailDisconnect: { address: accounts.mail.address } } : {}),
          ...(emailKept ? { emailKept } : {}),
          inbound, ...(yours ? { yourAccountsHtml: renderYourAccounts(yours, locale) } : {}), metaReview: deps.metaReview ?? null,
          chatPage: { served: deps.chatIngest !== undefined, url: chatKey ? `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/chat/${chatKey}` : null },
          telegram: { served: deps.telegramBot !== undefined, url: tgCode && deps.telegramBot ? `https://t.me/${deps.telegramBot.username}?start=${tgCode}` : null, greeting: tgGreeting },
          tiktok: { served: tiktokReady() !== null, account: tt ? { username: tt.username, needsAttention: tt.needsAttention !== null, euMessages: tt.euMessages, euLastAt: tt.euLastAt } : null },
        }),
        // CH1 — the screen says when a first message arrives, or a connection changes.
        ...(liveMark ? { live: liveRegion(locale, channelsWatch(liveMark)) } : {}),
      }));
  };
  for (const screen of CHANNEL_SCREENS) {
    if(screen==='alerts') continue;
    app.get(settingsHref(channelScreenHref(screen)), async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      return channelScreenPage(req, reply, s, screen);
    });
  }
  /**
   * Rule 104 — E-mail's ONE Save: the sending domain, the key name of its signature record and, where a first e-mail
   * can leave, the most first e-mails a day. Everything is checked first; a refusal sends the page back with what was
   * typed and the reason under its field, and nothing is saved. Then the same writes the older routes make
   * (`setSendingDomain`, `setOutreach`), each only where its value changed. Owner-only, as they are.
   */
  app.post(EMAIL_SAVE, async (req, reply) => {
    const sess = await ownerOnly(req, reply, 'outreach', channelScreenHref('email'));
    if (!sess) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const bid = parseBusinessId(sess.businessId);
    if (!bid.ok) return flashTo(reply, channelScreenHref('email'), 'domain.flash.failed');
    const typed = { domain: String(b['domain'] ?? '').trim(), selector: String(b['selector'] ?? '').trim(), ...(typeof b['cap'] === 'string' ? { cap: b['cap'].trim() } : {}) };
    const domain = typed.domain.toLowerCase();
    const selector = typed.selector.toLowerCase() || 'nomi';
    const now = await withTenantTx(deps.db, bid.value, async (tx) => ({ domain: await sendingDomain(tx, bid.value), email: (await outreachSettings(tx, bid.value)).get('email') }));
    // An empty domain where none was ever saved is nothing to save; emptied where one is saved is a refusal.
    const domainGiven = domain !== '' || now.domain !== null;
    const shaped = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain) && /^[a-z0-9][a-z0-9-]*$/.test(selector);
    const cap = typed.cap === undefined ? undefined : typed.cap === '' ? null : /^\d{1,5}$/.test(typed.cap) && Number(typed.cap) >= 1 ? Number(typed.cap) : false;
    const errors = {
      ...(domainGiven && !shaped ? { domain: t(locale, 'domain.flash.invalid') } : {}),
      ...(cap === false ? { cap: t(locale, 'outreach.flash.failed') } : {}),
    };
    if (Object.keys(errors).length) return channelScreenPage(req, reply, sess, 'email', { ...typed, errors });
    const domainChanged = domainGiven && (now.domain?.domain !== domain || now.domain.dkimSelector !== selector);
    const capChanged = cap !== undefined && cap !== false && (now.email?.dailyCap ?? null) !== cap;
    await withTenantTx(deps.db, bid.value, async (tx) => {
      if (domainChanged) await setSendingDomain(tx, bid.value, { domain, dkimSelector: selector, by: personOf(sess).name });
      if (capChanged) await setOutreach(tx, bid.value, { channel: 'email', enabled: now.email?.enabled === true, by: personOf(sess).name, dailyCap: cap as number | null });
    });
    return flashTo(reply, channelScreenHref('email'), domainChanged ? 'domain.flash.saved' : 'set.flash.saved');
  });

  // ── Nomi Phase E · My factory ──────────────────────────────────────────────
  // One calm page over the EXISTING profile / products / claims / channel read
  // models. Read-only by design: every change still happens on the surface that
  // owns it, so there is exactly one place that writes each thing.
  // Phase 4b (CC-11) — every channel this installation offers, as /app/channels states it.
  const businessOffer = async (businessId: string) => ({
    inbound: await inboundLinks(businessId),
    mailConnectable: Object.values(mailConnectable(deps.oauthClients ?? {}, deps.publicBaseUrl ?? null)).some(Boolean),
  });
  // THE WARMTH RUN, phase 7 — My business is a menu; each row's value is read
  // through the loader of the page it opens (`loadBusinessMenu`).
  // …and the screens a level down, each one former section of the page,
  // unchanged in substance: where customers reach you (the channels' one
  // home), who may be messaged, going live, what is promised, how you sell.
  /**
   * The switchboard (Settings › Channels) — each tool's state for the board. `none`: this installation has no client
   * for it, or (payments) the workspace's country or kind cannot use it. Read only.
   */
  const boardTools = async (businessId: BusinessId): Promise<BoardTools> => {
    const f = await withTenantTx(deps.db, businessId, (tx) => boardToolFacts(tx, businessId, deps.stripeConnect ? deps.stripeConnect.config.live : null));
    const ledger = (system: string, offered: boolean): BoardState => {
      const st = f.books[system];
      return st === 'connected' ? 'on' : st === 'connect_again' || st === 'stopped' ? 'attention' : offered ? 'off' : 'none';
    };
    const payments = Boolean(deps.stripeConnect) && booksShown() && !f.practice && (f.country === 'GB' || f.country === 'US');
    return {
      shopify: f.shopify ? 'on' : deps.credentialKey ? 'off' : 'none',
      catalogue: f.catalogue ? 'on' : 'off',
      stripe: f.stripe ? 'on' : payments ? 'off' : 'none',
      xero: ledger('xero', xeroReady()), quickbooks: ledger('quickbooks', qboReady()),
      odoo: ledger('odoo', Boolean(deps.credentialKey)), sheets: ledger('sheets', sheetsReady()),
    };
  };
  const BUSINESS_SCREEN_TITLE: Readonly<Record<BusinessScreen, (locale: Locale) => string>> = {
    channels: (l) => t(l, 'side.channelsAll'), allowlist: (l) => t(l, 'allowlist.title'),
    ready: (l) => t(l, 'business.row.live'), promises: (l) => t(l, 'settingsArea.promises'),
    how: (l) => t(l, 'factory.sellhow.title'),
  };
  /**
   * The settings overhaul (rule 104) — Settings › Assistant › Promises and words: the certifications and the price
   * promises (My business's own view) and, as a section, the words to avoid (`forbiddenSection`; `kept` when adding
   * a word was refused).
   */
  const WORDS = `${BUSINESS_SCREEN_PATH.promises}#words`;
  const promisesBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, kept: Kept | null = null): Promise<string> => {
    const [view, words, forms] = await Promise.all([
      loadFactory(deps.db, s.businessId, whatsappConfigured, await businessOffer(s.businessId), { rehearse: false }),
      loadForbidden(deps.db, s.businessId),
      // Jury fix D16 — returns and delivery are answered here; the answers are the owner's (rule 11), like How you sell.
      personOf(s).isOwner ? loadPromiseForms(deps.db, s.businessId) : Promise.resolve(null),
    ]);
    // Jury fix D7 — factory certifications are a factory's; "None of these" stands until one is on or it was said.
    const bidP = parseBusinessId(s.businessId);
    const reviewed = bidP.ok ? await withTenantTx(deps.db, bidP.value, (tx) => sql<{ r: boolean }>`
      select claims_reviewed_at is not null as r from onboarding_state where business_id = ${bidP.value}`.execute(tx)).then((x) => x.rows[0]?.r ?? false) : false;
    return renderBusinessScreen('promises', view, locale, flash, personOf(s), { wordsHtml: forbiddenSection(words, locale, kept),
      // B12 — the "stale order" days: a line and a door, for the owner.
      ...(forms || personOf(s).isOwner ? { promisesHtml: `${forms ? renderPromiseForms(forms, locale) : ''}${personOf(s).isOwner
        ? ordersDoor(locale, await loadOrderStaleDays(deps.db, s.businessId)) : ''}` } : {}),
      certs: { kind: (await loadBusinessKind(deps.db, s.businessId)).kind, reviewed } });
  };
  // Jury fix B12 — after how many days an order's stage is too old for the assistant to tell: its own page.
  app.get(ORDERS_PAGE, authed('factory', async (s, req, locale, reply) => {
    return { title: t(locale, 'pr.b12.orders'), bodyHtml: renderOrdersPage(locale,
      await loadOrderStaleDays(deps.db, s.businessId), takeFlash(req, reply), personOf(s).isOwner) };
  }));
  app.post(ORDERS_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', BUSINESS_SCREEN_PATH.promises);
    if (!s) return reply;
    const r = await saveOrderStaleDays(deps.db, s.businessId, ((req.body ?? {}) as Record<string, unknown>)['order_stale_days']);
    return r === 'saved' ? flashTo(reply, `${BUSINESS_SCREEN_PATH.promises}#orders`, 'hs.flash.saved')
      : r === 'bad_days' ? flashTo(reply, ORDERS_PAGE, 'pr.b12.flash.badDays') : reply.redirect(BUSINESS_SCREEN_PATH.promises);
  });
  app.post(PROMISES_SAVE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', BUSINESS_SCREEN_PATH.promises);
    if (!s) return reply;
    const r = await submitPromises(deps.db, s.businessId, (req.body ?? {}) as Record<string, unknown>, personOf(s).id, localeOf(req));
    const at = `${BUSINESS_SCREEN_PATH.promises}#returns`;
    return r === 'gone' ? reply.redirect(BUSINESS_SCREEN_PATH.promises)
      : flashTo(reply, at, r === 'held' ? 'hs.flash.savedHeld' : r === 'too_long' ? 'pr.d16.flash.tooLong' : 'hs.flash.saved');
  });
  app.get(BUSINESS_SCREEN_PATH.promises, authed('factory', async (s, req, locale, reply) =>
    ({ title: BUSINESS_SCREEN_TITLE.promises(locale), bodyHtml: await promisesBody(s, locale, takeFlash(req, reply)) })));
  for (const screen of Object.keys(BUSINESS_SCREEN_PATH) as BusinessScreen[]) {
    if(screen==='how'||screen==='promises') continue;
    app.get(settingsHref(BUSINESS_SCREEN_PATH[screen]), authed('factory', async (s, req, locale, reply) => {
      const flash = takeFlash(req, reply);
      const [view, menu] = await Promise.all([
        loadFactory(deps.db, s.businessId, whatsappConfigured, await businessOffer(s.businessId), { rehearse: screen === 'ready' }),
        Promise.resolve(undefined),
      ]);
      // KS6 — the approval the first connection waits for leads the channels' home.
      const bid = parseBusinessId(s.businessId);
      const approval = screen === 'channels' && bid.ok
        ? await withTenantTx(deps.db, bid.value, (tx) => approvalState(tx, bid.value)).catch(() => null) : null;
      // Rule 104 — technical details are the Channels page's last section, for whoever their page was for.
      const technical = screen === 'channels' && technicalFor(s)
        ? renderTechnicalSection(locale, await technicalParts(s), (req.query as { open?: unknown } | undefined)?.open === 'technical') : '';
      // The switchboard — where each selling and bookkeeping tool stands, beside the places customers write.
      const tools = screen === 'channels' && bid.ok ? await boardTools(bid.value).catch(() => null) : null;
      // Jury fix D3 — Go live is one page: the one list (D1), then Start and Stop, and what waits on others.
      const goLive = screen === 'ready' && bid.ok ? await goLiveExtras(s, bid.value, locale) : null;
      return { title: BUSINESS_SCREEN_TITLE[screen](locale),
        bodyHtml: renderBusinessScreen(screen, menu ? { ...view, menu } : view, locale, flash, personOf(s),
          { ...(approval ? { approvalHtml: renderApprovalCard(approval, locale, personOf(s), deps.legalContact ?? null) } : {}),
            ...(technical ? { technicalHtml: technical } : {}), ...(tools ? { tools } : {}), ...(goLive ? { goLive } : {}),
            ...(screen === 'channels' ? { metaReview: deps.metaReview ?? null } : {}) }) };
    }));
  }

  // M20.3 — going live, and coming back. Both go through the EXISTING service:
  // `activate` re-runs its own preconditions and refuses with the same blocker
  // codes My factory already shows, and both write channel_audit themselves.
  // Post/Redirect/Get, so a refresh never re-fires the most consequential
  // action in the product.
  // Phase 7 — the notice lands on the screen that holds the control: going
  // live and the Stop on Before-talking-to-customers, the list and who gets
  // replies on its own screen.
  const READY = BUSINESS_SCREEN_PATH.ready;
  const LISTED = BUSINESS_SCREEN_PATH.allowlist;
  const factoryFlash = (reply: FastifyReply, key: MessageKey, params?: Record<string, string | number>, to: string = READY) =>
    flashTo(reply, to, key, params);

  app.post('/app/business/activate', async (req, reply) => {
    // OWNER ONLY: the one step that cannot be undone — a buyer who has been
    // written to has been written to.
    const s = await ownerOnly(req, reply, 'messaging_activation', READY);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(READY);
    const r = await activate(deps.db, bid.value, personOf(s).id, { providerConfigured: whatsappConfigured });
    // A refusal names the same blocker the page was already showing, so the
    // owner never sees a reason that contradicts what they just read.
    return r.ok
      ? factoryFlash(reply, 'activation.flash.activated')
      : factoryFlash(reply, `activation.blocker.${r.code}` as MessageKey);
  });

  // M20.4 (F-06) — the owner decides who may be reached. Reuses the existing
  // allowlist services (they normalise the number and write channel_audit); this
  // adds no model and no permission system. Every flash below is derived from
  // what the service actually persisted, never assumed.
  app.post('/app/business/allowlist/add', async (req, reply) => {
    // Phase 4 — who may be written to during the pilot is the owner's call.
    const s = await ownerOnly(req, reply, 'messaging_activation', LISTED);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(LISTED);
    const b = (req.body ?? {}) as { phone?: string; label?: string };
    const label = String(b.label ?? '').trim() || null;
    const r = await addToAllowlist(deps.db, bid.value, String(b.phone ?? ''), label, personOf(s).id);
    return r.ok
      ? factoryFlash(reply, 'allowlist.flash.added', { who: label ?? r.phone }, LISTED)
      : factoryFlash(reply, 'allowlist.flash.invalid', undefined, LISTED);
  });

  app.post('/app/business/allowlist/remove', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', LISTED);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(LISTED);
    const phone = String((req.body as { phone?: string } | undefined)?.phone ?? '');
    const r = await archiveFromAllowlist(deps.db, bid.value, phone, personOf(s).id);
    return r.ok
      ? factoryFlash(reply, 'allowlist.flash.removed', { who: r.phone }, LISTED)
      : factoryFlash(reply, 'allowlist.flash.invalid', undefined, LISTED);
  });

  app.post('/app/business/deactivate', async (req, reply) => {
    // OWNER ONLY: the one step that cannot be undone — a buyer who has been
    // written to has been written to.
    const s = await ownerOnly(req, reply, 'messaging_activation', READY);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(READY);
    await deactivate(deps.db, bid.value, personOf(s).id, 'owner stopped messaging');
    return factoryFlash(reply, 'activation.flash.deactivated');
  });

  // WA (0120) — the end of pilot mode, and back: owner-only, like going live —
  // each decides who on WhatsApp may get a reply.
  for (const [path, on] of [['/app/business/pilot/end', false], ['/app/business/pilot/resume', true]] as const) {
    app.post(path, async (req, reply) => {
      const s = await ownerOnly(req, reply, 'messaging_activation', LISTED);
      if (!s) return reply;
      const bid = parseBusinessId(s.businessId);
      if (!bid.ok) return reply.redirect(LISTED);
      const r = await setPilotMode(deps.db, bid.value, personOf(s).id, on);
      // Jury fix D3 — the switch is on Go live: the notice lands there.
      return factoryFlash(reply, r === 'not_active' ? 'pilot.flash.not_active' : on ? 'pilot.flash.resumed' : 'pilot.flash.ended');
    });
  }

  // 0070 — the owner's Stop, on EVERY channel, and Start. Owner-only, like
  // turning WhatsApp on and off: each decides whether anything the assistant
  // writes can reach a buyer. Separate from WhatsApp's switch on purpose —
  // Start never skips WhatsApp's own checklist, and Stop binds the channels
  // that have no switch of their own.
  app.post('/app/business/stop-assistant', async (req, reply) => {
    // Phase 9 (rule 13) — pressed on the assistant's own page, the notice lands there.
    const from=(req.body as {from?:unknown}|undefined)?.from;
    const to = from === 'assistant' ? '/app/assistant' : from === 'employee' ? `${ASSISTANT_HOME}#stop` : READY;
    const s = await ownerOnly(req, reply, 'messaging_activation', to);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(to);
    const r = await stopAssistant(deps.db, bid.value, personOf(s).id);
    return factoryFlash(reply, r === 'stopped' ? 'assistant.stop.flash.stopped' : 'assistant.stop.flash.already', undefined, to);
  });
  app.post('/app/business/start-assistant', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', READY);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(READY);
    const r = await startAssistant(deps.db, bid.value, personOf(s).id);
    return factoryFlash(reply, r === 'started' ? 'assistant.stop.flash.started' : 'assistant.stop.flash.alreadyStarted');
  });

  const productFrom = (req: FastifyRequest): string | undefined => {
    const from = ((req.body ?? {}) as Record<string, unknown>)['from'];
    return typeof from === 'string' ? productReturnHref(from) : undefined;
  };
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
    const locale = localeOf(req);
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
    const locale = localeOf(req);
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
   * Rule 104 — How you sell as the owner sees it: the questions, and (only where the workspace keeps export settings)
   * the payment and delivery terms and the sample policy as its sections, with the page's one Save.
   */
  const sellingBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, kept: Kept | null = null): Promise<string> => {
    const v = await loadHub(deps.db, s.businessId);
    if (!v) return '';
    return renderHub(v, locale, flash, exportSettingsShown()
      ? sellingTermsSections(await loadTerms(deps.db, s.businessId), await loadSamples(deps.db, s.businessId), locale, personOf(s), kept) : '');
  };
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
    const s = await ownerOnly(req, reply, 'price_rules', '/app/assistant');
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
    const r = await saveShopProductRule(deps.db, s.businessId, personOf(s).id, { productId, pct: b['pct'] });
    if (!r.ok) {
      return reply.code(400).type('text/html; charset=utf-8').send(pricesPage(req, locale, renderPriceRules(
        await loadPriceRules(deps.db, s.businessId), locale, null, {}, { productId }, {}, {}, { pct: b['pct'] ?? '', productId })));
    }
    return flashTo(reply, `${PRICES_PATH}#p-${productId}`,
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
    const locale = localeOf(req);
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

  // ── M9.6 Employee Profile: personnel file over the existing trust data ────
  // Phase C: "who is she today?" composes her profile with EXISTING read
  // models — M14 knowledge (gaps + report), the operations snapshot (activity)
  // and the pilot feedback loop. No new query, no new storage.
  const herContext = async (businessId: string): Promise<HerContext> => {
    const [ops, snapshot, feedback] = await Promise.all([
      loadKnowledgeOps(deps.db, businessId, 'month'),
      loadOperationsSnapshot(deps.db, businessId, 'month', deps.provider, messagingEnabled),
      loadPilotFeedback(deps.db, businessId, 'month'),
    ]);
    return {
      taughtRecently: ops.report.factsAdded,
      corrected: ops.report.answersCorrected,
      handled: snapshot.activity.handled,
      draftsPrepared: snapshot.activity.draftsCreated,
      neededYou: feedback.conversationsNeedingYou,
      gaps: ops.gaps.slice(0, 5).map((g) => ({ question: g.question, count: g.count })),
    };
  };
  /**
   * THE WARMTH RUN, phase 7 — two doors, one data: what the assistant can
   * talk about, read through the very loaders My business draws from (the
   * profile, How you sell, the products), so nothing is entered twice and the
   * two pages cannot disagree.
   */
  const talkAbout = async (businessId: string, locale: Locale): Promise<TalkAbout> => {
    const [profile, products, hub, known] = await Promise.all([
      loadBusinessProfile(deps.db, businessId), loadProductList(deps.db, businessId), loadHub(deps.db, businessId),
      loadKnowledgeIndex(deps.db, businessId),
    ]);
    const sold = products.filter((p) => p.isActive);
    return {
      finished: profileFinished(profile),
      taught: known.business.length + known.products.reduce((n, p) => n + p.count, 0),
      certs: known.certs ?? [],
      selling: hub ? { answered: hub.order.filter((x) => hub.progress[x]?.state === 'answered').length, total: hub.order.length } : null,
      products: {
        total: sold.length,
        names: sold.slice(0, 3).map((p) => productName(locale, p)).filter((n): n is string => Boolean(n)),
      },
    };
  };
  // THE WARMTH RUN, phase 7 — the landing: the name, how much the assistant
  // does alone (the control, whole), and the menu. THE ADVISOR RUN (2026-10-06) —
  // one level into Settings (`ASSISTANT_HOME`), its first row; the rail's slot is the advisor's.
  /**
   * The settings overhaul (rule 104) — Reply permissions, drawn: the profile, the follow-up rule as it stands (or as
   * a refused Save typed it), for this viewer.
   */
  const permissionsBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, extra: PermissionsExtra = {}): Promise<string> => {
    const e = await loadEmployee(deps.db, s.businessId);
    const rule = extra.followUps ?? await withTenantTx(deps.db, s.businessId as BusinessId, tx => followUpRule(tx, s.businessId));
    return renderEmployee(e, locale, flash, personOf(s), { ...extra, followUps: rule });
  };
  app.get(ASSISTANT_HOME, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'settingsArea.permissions'), active: 'settings', bodyHtml: await permissionsBody(s, locale, takeFlash(req, reply)),
    }));
  });
  /** What a follow-up form typed, as a rule the page can draw again when the Save is refused. */
  const typedFollowUp = (input: { enabled?: unknown; delayDays?: unknown; wording?: unknown }) => ({
    enabled: input.enabled === '1', delayDays: /^[1-7]$/.test(String(input.delayDays)) ? Number(input.delayDays) : 2,
    wording: typeof input.wording === 'string' ? input.wording : '',
  });
  // The follow-up rule alone: the address the older form posted to, which still answers (rule 104: POST paths stay).
  // Jury fix D6 — the follow-up rule is a page of its own, with its own Save; Reply permissions links to it.
  app.get(FOLLOW_UPS_PAGE, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const rule = await withTenantTx(deps.db, s.businessId as BusinessId, tx => followUpRule(tx, s.businessId));
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'perm.d6.followUps'), active: 'settings', bodyHtml: renderFollowUpsPage(locale, takeFlash(req, reply), rule, personOf(s)),
    }));
  });
  app.post(FOLLOW_UPS_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'capability_grant', FOLLOW_UPS_PAGE); if (!s) return reply;
    const input = (req.body ?? {}) as { enabled?: unknown; delayDays?: unknown; wording?: unknown };
    const parsed = readFollowUpRule(input);
    if (!parsed.ok) return sentBack(req, reply, 'settings',
      renderFollowUpsPage(localeOf(req), null, typedFollowUp(input), personOf(s), parsed.reason));
    await withTenantTx(deps.db, s.businessId as BusinessId, tx => saveFollowUpRule(tx, s.businessId, parsed.rule, new Date()));
    return flashTo(reply, FOLLOW_UPS_PAGE, 'followUp.flash.saved');
  });
  app.post('/app/inbox/:conversationId/follow-ups/:runId/skip', async (req, reply) => {
    const { conversationId, runId } = req.params as { conversationId: string; runId: string };
    const here = UUID.test(conversationId) ? conversationUrl(conversationId) : '/app/inbox';
    const s = await ownerOnly(req, reply, 'capability_grant', here); if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(conversationId) || !UUID.test(runId)) return reply.redirect(here);
    const skipped = await withTenantTx(deps.db, bid.value, async tx => {
      await lockConversation(tx, conversationId);
      const run = (await sql<FollowUpRun>`select * from follow_up_runs where business_id = ${bid.value}::uuid
        and conversation_id = ${conversationId}::uuid and id = ${runId}::uuid
        and state in ('scheduled', 'draft', 'window_closed') for no key update skip locked`.execute(tx)).rows[0];
      return run ? cancelFollowUp(tx, run, 'owner_skipped', true) : false;
    });
    return flashTo(reply, here, skipped ? 'followUp.flash.skipped' : 'followUp.flash.changed');
  });
  // The settings overhaul (rule 104) — Settings › Assistant › Name and identity: the name customers read (confirmed
  // by its own act), one assistant's name, job and voice with the page's one Save (`?edit=` names another), who
  // answers, and adding one. "How sending without you works" is cut as a page (SETTINGS_MOVES sends it to Reply
  // permissions); the other former screens are sections of Reply permissions or pages of the Assistant area.
  app.get(NAME_HOME, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const flash = takeFlash(req, reply);
    const viewer = personOf(s);
    const e = await loadEmployee(deps.db, s.businessId);
    const edit = String((req.query as { edit?: unknown }).edit ?? '');
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'settingsArea.identity'), active: 'settings',
      bodyHtml: renderNameIdentity({ named: e.assistantNamed, pending: (e.pendingName ?? '').trim() || defaultAssistantName(locale) },
        viewer.isOwner ? await loadAssistants(deps.db, s.businessId) : [], locale, flash, viewer, UUID.test(edit) ? edit : null),
    }));
  });
  /**
   * G7 — new connections stopped by the operator (`connections_off`); KS6 —
   * or this workspace's first connection waits for the operator's approval
   * (0115). Both connect routes ask this one question; a failure to read it
   * reads as stopped. Null: nothing stands in the way.
   */
  const connectionRefusal = async (businessIdRaw: string): Promise<MessageKey | null> => {
    const b = parseBusinessId(businessIdRaw);
    if (!b.ok) return 'connect.flash.paused';
    const gate = await withTenantTx(deps.db, b.value, (tx) => connectionGate(tx, b.value)).catch(() => 'stopped' as const);
    return gate === 'stopped' ? 'connect.flash.paused' : gate === 'approval' ? 'connect.flash.approval'
      : gate === 'card' ? 'connect.flash.card' : null;
  };
  // G4 / R2 — the workspace's own rung, in its own transaction; a failure reads as none.
  const rungFor = async (businessIdRaw: string): Promise<0 | 1 | 2> => {
    const b = parseBusinessId(businessIdRaw);
    if (!b.ok) return 0;
    return withTenantTx(deps.db, b.value, (tx) => earnedRung(tx)).catch(() => 0 as const);
  };
  const KINDS = `${ASSISTANT_HOME}#reply-types`;
  const capAction = (verb: string, run: (biz: string, cap: string, actor: string) => Promise<{ code: import('../../pipeline/capability.js').CapabilityFlash }>) =>
    app.post(`${ASSISTANT_HOME}/capability/:capability/${verb}`, async (req, reply) => {
      // OWNER ONLY: deciding what Nomi may do unsupervised is the trust ladder
      // itself, and it is her judgement about her own business risk.
      const s = await ownerOnly(req, reply, 'capability_grant', ASSISTANT_HOME);
      if (!s) return reply;
      const locale = localeOf(req);
      const cap = (req.params as { capability: string }).capability;
      // A name that is not a capability is an address that does not exist (it was a 500: the write below threw).
      if (!(CAPABILITIES as readonly string[]).includes(cap)) return reply.callNotFound();
      // The single-capability grant is the same decision as a level, so it is
      // held to the same gate. Taking one back is never refused.
      if (verb === 'promote' && !(deps.autonomyReleased ?? autonomyReleased)()) {
        return flashTo(reply, KINDS, 'autonomy.flash.notReleased');
      }
      // G4 / R2 — and a workspace that signed itself up grants nothing past its rung.
      // (confirm_order is refused by the grant itself.)
      const need = rungOf(cap as Capability);
      if (verb === 'promote' && need <= 2 && need > await rungFor(s.businessId)) {
        return flashTo(reply, KINDS, 'autonomy.flash.notEarned');
      }
      const r = await run(s.businessId, cap, personOf(s).id);
      // Back to the table the buttons are in (Reply permissions › Each kind of reply), its notice at the top.
      return flashTo(reply, KINDS, `employee.flash.${r.code}` as MessageKey);
    });
  // T1 — how much she does on her own is the owner's choice, from day one. The
  // same gate as a single grant: it is the same decision, made for several at once.
  /**
   * Why a level may not be chosen, or null. The native-review gate, enforced where the choice is SAVED rather than
   * only where it is shown: a page that hides a control is a suggestion; a route that refuses it is the rule.
   * `waits` is always allowed: it is the setting that sends nothing without her, so nothing unreviewed can reach a
   * buyer through it — and it is how she takes back what she gave. G4 (0102) — and in a workspace that signed itself
   * up, sending alone is earned, not chosen; `waits` is never refused.
   */
  const levelRefusal = async (businessId: string, level: AutonomyLevel): Promise<MessageKey | null> =>
    level !== 'waits' && !(deps.autonomyReleased ?? autonomyReleased)() ? 'autonomy.flash.notReleased'
      : rungOfLevel(level) > await rungFor(businessId) ? 'autonomy.flash.notEarned' : null;
  /** The level, chosen (`chooseAutonomyLevel`, unchanged): the notice to show, or null when it did not save. */
  const chooseLevel = async (s: OwnerSession, level: AutonomyLevel): Promise<MessageKey | null> => {
    const r = await chooseAutonomyLevel(deps.db, s.businessId, level, personOf(s).id)
      .catch(() => ({ ok: false, changed: 0 }));
    if (!r.ok) return null;
    // V1-417 — the notice says what happens now, by the page's own answer (`aloneNow`).
    const held = level !== 'waits' && await loadEmployee(deps.db, s.businessId)
      .then((e) => aloneNow({ capabilities: e.capabilities, released: (deps.autonomyReleased ?? autonomyReleased)(), named: e.assistantNamed,
        ...(e.earned === undefined ? {} : { earned: e.earned }), stopped: e.stopped === true, silenced: e.silenced === true }).hold !== null)
      .catch(() => false);
    return held ? 'autonomy.flash.savedHeld' : 'autonomy.flash.saved';
  };
  // The level alone: the address the older form posted to; "Set every reply to wait for me" and "Choose this level
  // again" on Reply permissions still post here.
  app.post(`${ASSISTANT_HOME}/autonomy`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'capability_grant', ASSISTANT_HOME);
    if (!s) return reply;
    const level = String((req.body as { level?: string } | undefined)?.level ?? '');
    if (!isAutonomyLevel(level)) return flashTo(reply, `${ASSISTANT_HOME}#on-her-own`, 'people.flash.failed');
    const refused = await levelRefusal(s.businessId, level);
    if (refused) return flashTo(reply, `${ASSISTANT_HOME}#on-her-own`, refused);
    return flashTo(reply, `${ASSISTANT_HOME}#on-her-own`, await chooseLevel(s, level) ?? 'people.flash.failed');
  });
  /**
   * The settings overhaul (rule 104) — REPLY PERMISSIONS' ONE SAVE: the level and the follow-up rule, the page's
   * fields. Everything is checked first, by the checks the two older routes make (`levelRefusal`,
   * `readFollowUpRule`); a refusal draws the page again with everything typed kept and the reason under its field;
   * then the two saves that were always called are called (`chooseAutonomyLevel`, `saveFollowUpRule`).
   *
   * The level is chosen only when it was CHOSEN: the form carries the level the page was drawn with (`level_was`),
   * and a Save that leaves that level ticked while it is still the one set changes nothing about it. Choosing a
   * level, even the same one, is the owner deciding again (it ends a language's withdrawal and restamps the choice,
   * `chooseAutonomyLevel`), so a Save that only edits the follow-up words must not do it by the way; the page offers
   * "Choose this level again" where that is wanted. No level sent (none of the three applies and none was ticked, or
   * the workspace is offered none) leaves every kind as it is.
   */
  app.post(PERMISSIONS_SAVE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'capability_grant', ASSISTANT_HOME);
    if (!s) return reply;
    const input = (req.body ?? {}) as { level?: unknown; level_was?: unknown; enabled?: unknown; delayDays?: unknown; wording?: unknown; part?: unknown };
    // Jury fix D6 — the page's Save now carries the levels alone (the follow-ups have their own page): the rule is
    // left exactly as it is. A form drawn before the split still sends both, and both are saved as before.
    const levelsOnly = input.part === 'levels';
    const sent = typeof input.level === 'string' ? input.level : '';
    if (sent !== '' && !isAutonomyLevel(sent)) return flashTo(reply, `${ASSISTANT_HOME}#on-her-own`, 'people.flash.failed');
    const level = sent !== '' && isAutonomyLevel(sent) ? sent : null;
    const set = level === null ? null : await loadEmployee(deps.db, s.businessId)
      .then((e) => levelOf(Object.fromEntries(e.capabilities.map((c) => [c.capability, c.mode]))));
    const chosen = level !== null && !(level === input.level_was && level === set);
    const refused = chosen ? await levelRefusal(s.businessId, level) : null;
    const parsed = levelsOnly ? { ok: true as const, rule: null } : readFollowUpRule(input);
    if (refused || !parsed.ok) return sentBack(req, reply, 'settings', await permissionsBody(s, localeOf(req), null, {
      ...(parsed.ok ? (parsed.rule ? { followUps: parsed.rule } : {}) : { followUps: typedFollowUp(input) }), followUpError: parsed.ok ? null : parsed.reason, level, levelError: refused,
    }));
    let said: MessageKey = 'followUp.flash.saved';
    if (chosen) {
      const saved = await chooseLevel(s, level);
      if (!saved) return flashTo(reply, `${ASSISTANT_HOME}#on-her-own`, 'people.flash.failed');
      said = saved;
    }
    if (parsed.rule) { const rule = parsed.rule; await withTenantTx(deps.db, s.businessId as BusinessId, tx => saveFollowUpRule(tx, s.businessId, rule, new Date())); }
    else if (!chosen) said = 'perm.d6.flash.unchanged';
    return flashTo(reply, ASSISTANT_HOME, said);
  });
  capAction('promote', (b, c, actor) => promoteCapability(deps.db, b, c, actor));
  capAction('revoke', (b, c, actor) => revokeCapability(deps.db, b, c, actor));

  // THE ADVISOR RUN — the assistant's page moved into Settings. Its old address still arrives: a bookmark,
  // an alert's link, a tab left open. A page is sent on (302, as /app/conversations is; the browser keeps the
  // #part); a form posted from a page drawn before the move goes on as itself, method and fields kept (308),
  // to the one handler above — so nothing posted to the old address is lost, and nothing is handled twice.
  // Signed out, they say nothing of where anything moved: the sign-in first, like every other /app route (M35).
  app.get('/app/employee', async (req, reply) => sessionOf(req) ? reply.redirect(ASSISTANT_HOME, 302) : reply.redirect('/login'));
  app.get('/app/employee/*', (req, reply) => {
    const suffix=(req.params as {'*':string})['*'];
    return movedPage(dailyAssistantScreen(suffix) ?? assistantMoved(`/app/settings/${'assistant'}/${suffix}`) ?? ASSISTANT_HOME)(req,reply);
  });
  app.post('/app/employee/*', async (req, reply) => !sessionOf(req) ? reply.redirect('/login')
    : reply.redirect(assistantMoved(`/app/settings/${'assistant'}/${(req.params as { '*': string })['*']}`) ?? ASSISTANT_HOME, 308));

  // ── M34.7 抽查: the owner answers a spot check ────────────────────────────
  // The buttons post the wire words parseSpotCheckReply already understands
  // (好 / 有问题) and the correction box posts whatever she typed — the same
  // shape as the inbox's draft actions, and the reason that parser needed no
  // change to become reachable.
  app.post(`${ASSISTANT_HOME}/spot-check/:id`, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const answer = String((req.body as { answer?: string } | undefined)?.answer ?? '');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(ASSISTANT_HOME);
    const r = await withTenantTx(deps.db, bid.value, (tx) => answerSpotCheck(tx, bid.value, id, answer));
    const key = !r.answered ? 'spotcheck.flash.gone'
      : r.verdict === 'correct' ? 'spotcheck.flash.ok'
      : r.verdict === 'serious' ? 'spotcheck.flash.problem'
      : 'spotcheck.flash.fixed';
    // Phase 7 — back to the checks, where the next one waits (or the screen says none do).
    return flashTo(reply, '/app/assistant/review', key as MessageKey);
  });

  // ── M35.1 · the owner issues and revokes the buyer's proof link ───────────
  //
  // It lives on the conversation because that is where the quote lives. Both
  // actions are audited on the conversation like every other owner action, and
  // both go through the same session guard as the rest of /app.
  const proofAction = (
    verb: string,
    run: (biz: string, cid: string) => Promise<{ code: 'issued' | 'revoked' | 'failed' }>,
  ) =>
    app.post(`/app/inbox/:conversationId/proof${verb}`, async (req, reply) => {
      const sess = sessionOf(req);
      if (!sess) return reply.redirect('/login');
      const locale = localeOf(req);
      const cid = (req.params as { conversationId: string }).conversationId;
      const r = await run(sess.businessId, cid);
      return flashTo(reply, conversationUrl(cid), `proof.owner.flash.${r.code}` as MessageKey);
    });

  proofAction('', async (biz, cid) => {
    const bid = parseBusinessId(biz);
    if (!bid.ok) return { code: 'failed' as const };
    const quoteId = await withTenantTx(deps.db, bid.value, (tx) =>
      loadProofLinkState(tx, cid).then((p) => p.quoteId));
    if (!quoteId) return { code: 'failed' as const };
    const issued = await issueProofLink(deps.db, biz, quoteId);
    if (!issued) return { code: 'failed' as const };
    await withTenantTx(deps.db, bid.value, (tx) =>
      tenantRepos(tx, bid.value).events.append(cid as never, 'proof_issued', { quoteId }));
    return { code: 'issued' as const };
  });

  proofAction('/revoke', async (biz, cid) => {
    const bid = parseBusinessId(biz);
    if (!bid.ok) return { code: 'failed' as const };
    const state = await withTenantTx(deps.db, bid.value, (tx) => loadProofLinkState(tx, cid));
    if (!state.token) return { code: 'failed' as const };
    const r = await revokeProofLink(deps.db, biz, state.token);
    if (!r.revoked) return { code: 'failed' as const };
    await withTenantTx(deps.db, bid.value, (tx) =>
      tenantRepos(tx, bid.value).events.append(cid as never, 'proof_revoked', { quoteId: state.quoteId }));
    return { code: 'revoked' as const };
  });

  // The old list is now the complete Customers directory. A signed-in, temporary redirect carries its search.
  app.get(MERGED_INTO_BUYERS, async (req, reply) => {
    if (!sessionOf(req)) return reply.redirect('/login');
    const q = (req.query as { q?: unknown } | undefined)?.q;
    const typed = typeof q === 'string' ? q.trim() : '';
    return reply.redirect(typed ? `/app/customers?q=${encodeURIComponent(typed)}` : '/app/customers');
  });

  // ── M9.7 the buyer's own page: what is known about one buyer ──────────────
  app.get('/app/conversations/:conversationId', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    const linked = bid.ok && UUID.test(conversationId) ? (await withTenantTx(deps.db, bid.value, (tx) =>
      sql<{client_id:string|null}>`select client_id::text from conversations where id = ${conversationId}::uuid
        and business_id = ${bid.value}::uuid and not owner_testing`.execute(tx))).rows[0] : null;
    if (!linked) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title:t(locale,'nav.customers'),active:'customers',
      bodyHtml:missingPage(locale,t(locale,'conv.notFound'),{href:'/app/customers',label:t(locale,'customers.back')}),
    }));
    if (linked.client_id) return movedPage(`/app/customers/${encodeURIComponent(linked.client_id)}?conversation=${encodeURIComponent(conversationId.toLowerCase())}`)(req, reply);
    // Keep the old clientless file contract; there is no client ID to manufacture for a canonical record.
    const file = await loadCustomerFile(deps.db, s.businessId, conversationId);
    if (!file) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.inbox'), active: 'inbox',
      bodyHtml: missingPage(locale, t(locale, 'conv.notFound'), { href: '/app/inbox', label: t(locale, 'inbox.detail.back') }),
    }));
    const flash = takeFlash(req, reply);
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: customerFileTitle(locale, file), active: 'inbox',
      bodyHtml: renderCustomerFile(file, locale, new Date(), flash, personOf(s)),
    }));
  });

  /**
   * 0126 — the old "Record the request" button. Deleting is now one act
   * (below); a page left open from before posts here and is told so: nothing
   * is recorded, nothing erased.
   */
  app.post('/app/conversations/:conversationId/deletion', async (req, reply) => {
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const here = `/app/conversations/${encodeURIComponent(conversationId)}#deletion`;
    const s = await ownerOnly(req, reply, 'data_rights', here);
    if (!s) return reply;
    return flashTo(reply, here, 'conv.deletion.flash.moved');
  });

  /**
   * 0126 — "DELETE THIS CUSTOMER'S DATA NOW": the request (theirs from chat,
   * one already open, or a new one with the owner's note of how they asked)
   * and the database's erasure, in one transaction (`eraseCustomerNow`).
   * OWNER-ONLY twice: the route (`data_rights`) and the database
   * (`erase_customer` checks the person, and takes the workspace from the
   * transaction — another business's customer cannot be reached). With no
   * script, the first post is answered with a page that asks. After it, the
   * owner lands on Your data, where the request shows as done, and the notice
   * says what went and what stayed. Nothing is sent to the customer (rule 18).
   * The operator is sent the erasure's ledger line, ids only — the copy that
   * outlives a restore.
   */
  app.post('/app/conversations/:conversationId/deletion/erase', async (req, reply) => {
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const from = b['from'] === 'data' ? 'data' : 'conversation';
    const here = from === 'data' ? '/app/settings/data#buyers' : `/app/conversations/${encodeURIComponent(conversationId)}#deletion`;
    const s = await ownerOnly(req, reply, 'data_rights', here);
    if (!s) return reply;
    const locale = localeOf(req);
    const raw = String(b['note'] ?? '');
    const checked = raw.trim() === '' ? null : buyerDeletionNote(raw);
    if (checked && !checked.ok) return flashTo(reply, here, 'conv.deletion.flash.note_long', { n: BUYER_NOTE_MAX });
    const note = checked?.ok ? checked.value : null;
    if (b['asked'] !== '1') {
      // With no script: the page that asks. It names who, and what goes and stays.
      const bid = parseBusinessId(s.businessId);
      const buyer = bid.ok && /^[0-9a-f-]{36}$/i.test(conversationId)
        ? await withTenantTx(deps.db, bid.value, async (tx) => {
            const row = (await sql<{ name: string | null; client: string }>`
              select c.display_name as name, c.id::text as client from conversations v join clients c on c.id = v.client_id
               where v.id = ${conversationId}::uuid`.execute(tx)).rows[0];
            return row ? { name: row.name, samePerson: await samePersonOf(tx, row.client) } : undefined;
          }) : undefined;
      if (!buyer) return reply.redirect('/app/inbox');
      return reply.type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'erase.ask.title'), active: 'inbox',
        bodyHtml: renderEraseAsk(locale, { conversationId, buyer: buyer.name, note, from, samePerson: buyer.samePerson }),
      }));
    }
    const r = await eraseCustomerNow(deps.db, s.businessId, conversationId, note, personOf(s).id);
    if (r.outcome === 'not_found') return reply.redirect('/app/inbox');
    if (r.outcome === 'note_missing') return flashTo(reply, here, 'conv.deletion.flash.note_missing');
    if (r.outcome === 'note_long') return flashTo(reply, here, 'conv.deletion.flash.note_long', { n: BUYER_NOTE_MAX });
    if (r.outcome === 'not_owner') return flashTo(reply, here, 'staff.notAllowed');
    if (r.outcome === 'busy') return flashTo(reply, here, 'data.flash.busy');
    if (r.outcome === 'refused') {
      req.log.error({ err: r.error }, 'a customer erasure was refused');
      if (deps.reportError) void deps.reportError(r.error, 'web', { route: 'POST /app/conversations/:conversationId/deletion/erase', businessId: s.businessId });
      return flashTo(reply, here, 'data.flash.eraseRefused');
    }
    facts.evict(s.businessId);
    if (deps.systemMail && deps.legalContact) {
      const mail = erasureNotice('customer', r.lines);
      void deps.systemMail.send({ to: deps.legalContact, ...mail }).then(
        // D12 (0141) — noted once it went; if it did not, the fifteen-minute job sends the lines.
        async (m) => { if (!m.ok) req.log.warn({ reason: m.error }, 'customer erasure notice could not be sent'); else await markLedgerMailed(deps.db, ledgerIds(r.lines)); },
        (e: unknown) => req.log.warn({ err: e }, 'customer erasure notice could not be sent'),
      );
    }
    // What went, then each thing that stayed and why — in the owner's words.
    return flashTo(reply, '/app/settings/data#buyers', [
      { key: 'data.flash.erased' },
      ...(r.samePerson > 0 ? [{ key: 'data.flash.erasedSamePerson' as const, params: { n: show.count(locale, r.samePerson) } }] : []),
      ...(r.ordersKept > 0 ? [{ key: 'data.flash.erasedOrders' as const, params: { n: show.count(locale, r.ordersKept) } }] : []),
      ...(r.doNotContactKept > 0 ? [{ key: 'data.flash.erasedDoNotContact' as const }] : []),
      { key: 'data.flash.erasedRecord' },
    ]);
  });

  /**
   * 0076 — the owner decides a request noted from a message was not a
   * deletion request. Owner-only, like recording one: it is the business's
   * answer to a buyer's legal request. Nothing is deleted and nothing is sent;
   * the row stops waiting and keeps who decided and when.
   */
  app.post('/app/conversations/:conversationId/deletion/dismiss', async (req, reply) => {
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const here = `/app/conversations/${encodeURIComponent(conversationId)}`;
    const s = await ownerOnly(req, reply, 'data_rights', here);
    if (!s) return reply;
    const r = await dismissDeletionAsk(deps.db, s.businessId, conversationId, personOf(s).id);
    return flashTo(reply, here, r === 'dismissed' ? 'conv.deletion.flash.dismissed'
      : r === 'not_waiting' ? 'conv.deletion.flash.not_waiting' : 'data.flash.failed');
  });

  /**
   * 0135 — the customer asked to hear from the business again: only the owner
   * lifts their stop (`messaging_activation` — who may be written to is a
   * go-live condition, rule 11). On the audit trail; the row stays as the
   * record that they once asked.
   */
  app.post('/app/conversations/:conversationId/opt-out/lift', async (req, reply) => {
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const here = customerActionHref(req, `/app/conversations/${encodeURIComponent(conversationId)}`);
    const s = await ownerOnly(req, reply, 'messaging_activation', here);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const r = await withTenantTx(deps.db, bid.value, (tx) => liftOptOut(tx, bid.value, { conversationId, actor: personOf(s).id, now: new Date() }));
    return flashTo(reply, `${here}#opt-out`, r === 'lifted' ? 'conv.optOut.flash.lifted' : 'conv.optOut.flash.none');
  });

  /**
   * 0135 — a message that asked to stop and was not caught: anyone looking
   * after the customer records it. It only ever stops sending.
   */
  app.post('/app/conversations/:conversationId/opt-out/record', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const here = customerActionHref(req, `/app/conversations/${encodeURIComponent(conversationId)}`);
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(conversationId)) return reply.redirect('/app/inbox');
    const r = await withTenantTx(deps.db, bid.value, async (tx) => {
      await lockConversation(tx, conversationId);
      return recordOwnersOptOut(tx, bid.value, { conversationId, actor: personOf(s).id, now: new Date() });
    });
    return flashTo(reply, `${here}#opt-out`, r === 'no_identity' ? 'conv.optOut.flash.none' : 'conv.optOut.flash.recorded');
  });

  // What she calls him — owner or staff, whoever is looking after him. The
  // channel's own name fills the blank first; this is the correction.
  app.post('/app/conversations/:conversationId/name', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const raw = String((req.body as { name?: unknown } | undefined)?.name ?? '');
    const r = await renameBuyer(deps.db, s.businessId, conversationId, raw, personOf(s).name);
    if (r === 'not_found') return reply.redirect('/app/inbox');
    const key = `conv.flash.name${r === 'saved' ? 'Saved' : r === 'cleared' ? 'Cleared' : 'Invalid'}` as MessageKey;
    return flashTo(reply, customerActionHref(req, `/app/conversations/${encodeURIComponent(conversationId)}`), key, { buyer: t(locale, 'common.buyer') });
  });

  app.get('/app/business/prices', movedPage(PRICES_PATH));
  for(const [old,destination] of Object.entries(SETTINGS_MOVES)) app.get(old,movedPage(destination));
  for(const suffix of ['', '/confirm'])app.get('/app/business/selling/:q'+suffix,(req,reply)=>movedPage('/app/assistant/selling/'+encodeURIComponent(String((req.params as {q:string}).q).replaceAll('_','-'))+suffix)(req,reply));
  app.get('/app/replies', movedPage('/app/inbox/replies'));
  app.get('/app/replies/:id', (req, reply) => movedPage(`/app/inbox/replies/${encodeURIComponent((req.params as { id: string }).id)}`)(req, reply));
  app.get('/app/analytics', movedPage('/app/results'));
  app.get('/app/guide', movedPage(GO_LIVE_PATH));
  app.get('/app/onboarding', movedPage(GO_LIVE_PATH));
  app.get('/app/onboarding/activity', movedPage('/app/results'));
  app.get(screenHref('month'), movedPage('/app/results#assistant'));

  for (const [old, current] of [
    ['/app/labels', '/app/customers/labels'], ['/app/surveys', '/app/customers/feedback'],
    ['/app/contacts', '/app/customers/outreach'], ['/app/contacts/suppress', '/app/customers/outreach/suppress'],
    ['/app/contacts/write', '/app/customers/outreach/write'], ['/app/prospects', '/app/customers/outreach/find'],
    ['/app/sequences', '/app/customers/outreach/sequences'],
  ] as const) app.get(old, movedPage(current));
  app.get('/app/sequences/:id', (req, reply) => movedPage(`/app/customers/outreach/sequences/${encodeURIComponent((req.params as {id:string}).id)}`)(req, reply));

  app.get('/app/customers', authed('customers', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) { reply.code(404); return missingPage(locale, t(locale, 'inbox.notFound'), {href:'/app',label:t(locale,'nav.home')}); }
    const query = customerQuery(req);
    const filters = customerFilters(query);
    const [data, labels, choices, segments, pairs] = await withTenantTx(deps.db, bid.value, async (tx) => [
      await readCustomersPage(tx, {businessId:bid.value,viewerId:personOf(s).id,...query,filters}), await listLabels(tx,bid.value),
      await customerFilterChoices(tx, bid.value), await listSegments(tx, bid.value),
      // Jury fix E13 — Labels and "Possible same person" fold into this page: a door each, with its count.
      (await suggestedPairs(tx, 50)).length,
    ] as const);
    const folds = foldDoors(locale, [
      { href: '/app/customers/labels', label: 'customers.labels', count: labels.length, keep: true },
      { href: '/app/customers/same-person', label: 'samePerson.nav', count: pairs },
    ]);
    reply.header('cache-control','private, no-store');
    // Block 4.4 — the notice a route left on its way here (staff sent away from the customer import, "the owner
    // decides"): drawn above the list, as Labels and Feedback draw theirs, and cleared once read.
    return {title:t(locale,'customers.all'),bodyHtml:customerArea(`${flashBanner(takeFlash(req, reply))}${renderCustomers(data,locale,new Date(),{labels,returnHref:req.url,choices,owner:personOf(s).isOwner,segments,folds})}`,locale,'all')};
  }));
  // Jury fix G4 (IA-27) — one customer typed in, by the owner (the customer list is theirs to grow, as the import is).
  app.get('/app/customers/add', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').header('cache-control', 'private, no-store').send(page(req, {
      title: t(locale, 'juryG.customer.add.title'), active: 'customers', bodyHtml: customerArea(renderCustomerAdd(locale), locale, 'all') }));
  });
  /** A field over its length rolls the whole save back, and the form comes back saying which. */
  class FieldTooLong extends Error { constructor(readonly field: string, readonly fields: readonly { id: string; name: string }[]) { super('field too long'); } }
  const detailsOf = (req: FastifyRequest): CustomerDetails => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const v = (k: string) => typeof b[k] === 'string' ? (b[k] as string).slice(0, 2000) : '';
    return { name: v('name'), phone: v('phone'), email: v('email'), country: v('country'), language: v('language'), notes: v('notes') };
  };
  app.post('/app/customers/add', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/customers');
    const d = detailsOf(req);
    const out = await withTenantTx(deps.db, bid.value, (tx) => addCustomer(tx, bid.value, d, personOf(s).id));
    if (out.ok) return flashTo(reply, `/app/customers/${encodeURIComponent(out.id)}`, 'juryG.customer.flash.added', { name: d.name.trim() || d.phone.trim() || d.email.trim() });
    if ('exists' in out) return flashTo(reply, `/app/customers/${encodeURIComponent(out.exists)}`, 'juryG.customer.flash.exists');
    return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'juryG.customer.add.title'), active: 'customers', bodyHtml: customerArea(renderCustomerAdd(locale, d, out.error), locale, 'all') }));
  });
  // Jury fix G4 (DESK-37) — the list as a file, with the filters and order the owner is looking at. Owner only: it is
  // every customer's contact details at once. Read 100 at a time through the list's own query, up to EXPORT_MAX.
  app.get('/app/customers/export.csv', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/customers');
    const query = customerQuery(req);
    const filters = customerFilters(query);
    const EXPORT_MAX = 20_000;
    const lines: string[] = [['name', 'phone', 'email', 'channels', 'labels', 'orders', 'spent', 'currency', 'last_contact'].join(',')];
    await withTenantTx(deps.db, bid.value, async (tx) => {
      let after: string | undefined;
      for (let n = 0; n < EXPORT_MAX; n += 100) {
        const p = await readCustomersPage(tx, { businessId: bid.value, viewerId: personOf(s).id,
          ...(query.q !== undefined ? { q: query.q } : {}), ...(query.label !== undefined ? { label: query.label } : {}),
          filters, size: 100, ...(after ? { after } : {}) });
        for (const r of p.rows) lines.push([r.name ?? '', r.phone ?? '', r.email ?? '', r.channels.join(' '), r.labels.map((l) => l.name).join('; '),
          String(r.value.orders), r.value.spent ? String(r.value.spent.amount) : '', r.value.spent?.currency ?? '',
          r.lastContactAt ? r.lastContactAt.toISOString() : ''].map(csvCell).join(','));
        if (!p.next) break;
        after = p.next;
      }
    });
    const stamp = new Date().toISOString().slice(0, 10);
    return reply.header('cache-control', 'private, no-store').header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="customers-${stamp}.csv"`)
      .send(`\ufeff${lines.join('\r\n')}\r\n`);
  });
  // Jury fix G4 — the customer's own details, changed by the owner: a form of its own, opened from their page.
  const detailsPage = (req: FastifyRequest, reply: FastifyReply, id: string, d: CustomerDetails, error: DetailsError | null,
    custom: CustomFields, bad = false) => {
    const locale = localeOf(req);
    return reply.code(error || bad ? 400 : 200).type('text/html; charset=utf-8').header('cache-control', 'private, no-store').send(page(req, {
      title: t(locale, 'juryG.customer.details'), active: 'customers', bodyHtml: customerArea(renderCustomerDetails(locale, id, d, error, custom), locale, 'all') }));
  };
  /** The typed values of the business's own fields: `field.<id>` → value. */
  const fieldValuesOf = (req: FastifyRequest): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries((req.body ?? {}) as Record<string, unknown>)) {
      const m = /^field\.([0-9a-f-]{36})$/i.exec(k);
      if (m && typeof v === 'string') out[m[1]!.toLowerCase()] = v.slice(0, 2000);
    }
    return out;
  };
  app.get('/app/customers/:clientId/details', async (req, reply) => {
    const id = (req.params as { clientId: string }).clientId;
    const s = await ownerOnly(req, reply, 'data_rights', `/app/customers/${encodeURIComponent(id)}`);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const got = bid.ok && UUID.test(id) ? await withTenantTx(deps.db, bid.value, async (tx) => {
      const d = await readDetails(tx, bid.value, id.toLowerCase());
      return d ? { d, fields: await listCustomerFields(tx, bid.value), values: await readFieldValues(tx, bid.value, id.toLowerCase()) } : null;
    }) : null;
    if (!got) return reply.callNotFound();
    return detailsPage(req, reply, id.toLowerCase(), got.d, null, { fields: got.fields, values: Object.fromEntries(got.values.map((v) => [v.fieldId, v.value])) });
  });
  app.post('/app/customers/:clientId/details', async (req, reply) => {
    const id = (req.params as { clientId: string }).clientId;
    const back = `/app/customers/${encodeURIComponent(id)}`;
    const s = await ownerOnly(req, reply, 'data_rights', back);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(id)) return reply.callNotFound();
    const d = detailsOf(req);
    const typed = fieldValuesOf(req);
    // The details and the business's own fields are one save: either both land or neither does.
    const out = await withTenantTx(deps.db, bid.value, async (tx) => {
      const fields = await listCustomerFields(tx, bid.value);
      const saved = await saveDetails(tx, bid.value, id.toLowerCase(), d);
      if (!saved.ok) return { saved, fields, tooLong: null };
      const own = await saveFieldValues(tx, bid.value, id.toLowerCase(), typed);
      if (!own.ok) throw new FieldTooLong(own.field, fields);
      return { saved, fields, tooLong: null };
    }).catch((e: unknown) => { if (e instanceof FieldTooLong) return { saved: { ok: true as const }, fields: e.fields, tooLong: e.field }; throw e; });
    if (out.saved.ok && !out.tooLong) return flashTo(reply, back, 'juryG.customer.flash.saved');
    if (!out.saved.ok && out.saved.error === 'gone') return flashTo(reply, '/app/customers', 'juryG.customer.flash.gone');
    return detailsPage(req, reply, id.toLowerCase(), d, out.saved.ok || out.saved.error === 'gone' ? null : out.saved.error, { fields: out.fields, values: typed, tooLong: out.tooLong }, true);
  });
  // Jury fix G4 part 2 (0261, DESK-M17) — the business's own fields, named and taken off by the owner.
  const fieldsPage = (req: FastifyRequest, reply: FastifyReply, fields: readonly { id: string; name: string }[], error: 'name' | 'exists' | 'limit' | null, typed: string) => {
    const locale = localeOf(req);
    return reply.code(error ? 400 : 200).type('text/html; charset=utf-8').header('cache-control', 'private, no-store').send(page(req, {
      title: t(locale, 'juryG.fields.title'), active: 'customers', bodyHtml: customerArea(`${flashBanner(takeFlash(req, reply))}${renderCustomerFields(locale, fields, error, typed)}`, locale, 'all') }));
  };
  app.get('/app/customers/fields', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/customers');
    return fieldsPage(req, reply, await withTenantTx(deps.db, bid.value, (tx) => listCustomerFields(tx, bid.value)), null, '');
  });
  app.post('/app/customers/fields', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers/fields');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/customers');
    const raw = (req.body as Record<string, unknown> | undefined)?.['name'];
    const name = typeof raw === 'string' ? raw.slice(0, 200) : '';
    const out = await withTenantTx(deps.db, bid.value, async (tx) => ({ r: await addCustomerField(tx, bid.value, name, personOf(s).id), fields: await listCustomerFields(tx, bid.value) }));
    if (out.r.ok) return flashTo(reply, '/app/customers/fields', 'juryG.fields.flash.added', { name: name.replace(/\s+/g, ' ').trim() });
    return fieldsPage(req, reply, out.fields, out.r.reason, name);
  });
  app.post('/app/customers/fields/:id/remove', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers/fields');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { id: string }).id;
    if (bid.ok && UUID.test(id)) await withTenantTx(deps.db, bid.value, (tx) => removeCustomerField(tx, bid.value, id, personOf(s).id));
    return flashTo(reply, '/app/customers/fields', 'juryG.fields.flash.removed');
  });
  // Jury fix G4 part 2 (0261, DESK-M17) — a Customers list saved by name: its filters, as the list's own address.
  app.post('/app/customers/segments', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/customers');
    const b = (req.body ?? {}) as Record<string, unknown>;
    const query = segmentQuery(Object.fromEntries(new URLSearchParams(typeof b['query'] === 'string' ? b['query'].slice(0, 2000) : '')));
    const name = typeof b['name'] === 'string' ? b['name'].slice(0, 200) : '';
    const out = await withTenantTx(deps.db, bid.value, (tx) => saveSegment(tx, bid.value, name, query, personOf(s).id));
    const to = `/app/customers${query ? `?${query}` : ''}`;
    return out.ok ? flashTo(reply, to, 'juryG.customers.saved.flash.saved', { name: name.replace(/\s+/g, ' ').trim() })
      : flashTo(reply, to, 'juryG.customers.saved.flash.refused');
  });
  app.post('/app/customers/segments/:id/remove', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { id: string }).id;
    if (bid.ok && UUID.test(id)) await withTenantTx(deps.db, bid.value, (tx) => removeSegment(tx, bid.value, id, personOf(s).id));
    return flashTo(reply, '/app/customers', 'juryG.customers.saved.flash.removed');
  });
  // Jury fix E5 — one search for the whole workspace, at the rail's foot (globalSearch.ts). Invoices are searched for
  // the owner only, where Books is on (staff do not read Books; an accountant's routes are the books', ACCOUNTANT_ALSO).
  app.get('/app/search', authed('search', async (s, req, locale, reply) => {
    reply.header('cache-control', 'private, no-store');
    const raw = (req.query as Record<string, unknown> | undefined)?.['q'];
    const q = typeof raw === 'string' ? raw.trim().slice(0, SEARCH_MAX) : '';
    const bid = parseBusinessId(s.businessId);
    if (!q || !bid.ok) return { title: t(locale, 'search.title'), bodyHtml: renderSearch(locale, q, null) };
    const hits = await withTenantTx(deps.db, bid.value, (tx) => searchWorkspace(tx, q, { invoices: booksShown() && personOf(s).isOwner }));
    return { title: t(locale, 'search.title'), bodyHtml: renderSearch(locale, q, hits) };
  }));
  // Jury fix E7 — the alerts list's place at the rail's foot (alertsList.ts): what C4's batched alerts tell, read now.
  app.get('/app/alerts', authed('alerts', async (s, _req, locale, reply) => {
    reply.header('cache-control', 'private, no-store');
    const bid = parseBusinessId(s.businessId);
    const now = bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => readAlertsNow(tx)) : { replies: 0, window: 0, failed: 0 };
    return { title: t(locale, 'deskAlerts.title'), bodyHtml: renderAlerts(locale, now, { settings: true }) };
  }));
  app.get('/app/customers/orders', authed('customers', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) { reply.code(404); return missingPage(locale,t(locale,'order.notFound'), {href:'/app/customers',label:t(locale,'customers.back')}); }
    const query = customerQuery(req);
    const data = await withTenantTx(deps.db,bid.value,(tx)=>readCustomerOrdersPage(tx,{businessId:bid.value,...query,
      ...(query.client !== undefined ? {clientId:query.client} : {})}));
    reply.header('cache-control','private, no-store');
    // Jury fix E13 — sample requests fold into Orders: a door, with how many wait, where samples are a thing at all.
    const samples = exportSettingsShown() ? (await loadSamples(deps.db, s.businessId)).waiting.length : 0;
    const folds = foldDoors(locale, [{ href: '/app/customers/samples', label: 'settingsArea.sampleRequests', count: samples }]);
    return {title:t(locale,'customers.orders'),bodyHtml:customerArea(renderCustomerOrders(data,locale,new Date(),{returnHref:req.url,folds}),locale,'orders')};
  }));

  app.get('/app/assistant', authed('assistant', async (s, req, locale, reply) => {
    const bid=parseBusinessId(s.businessId);
    const [employee,context,attention]=await Promise.all([loadEmployee(deps.db,s.businessId),herContext(s.businessId),
      bid.ok?readAttention(deps.db,bid.value).catch(()=>null):Promise.resolve(null)]);
    // Jury fix D4 — what waits is counted where Today counts it, so the two pages cannot disagree.
    const waiting=attention?{approvals:attention.pendingApprovals,handoffs:attention.handoffs}:undefined;
    return {title:t(locale,'nav.assistant'),bodyHtml:renderAssistantOverview(employee,locale,personOf(s),takeFlash(req,reply),context,waiting)};
  }));
  for(const screen of ['checks','history','learning','talk'] as const)app.get(`${ASSISTANT_HOME}/${screen}`,movedPage(dailyAssistantScreen(screen)!));
  app.get('/app/assistant/review',authed('assistant',async(s,req,locale,reply)=>({title:t(locale,'assistantArea.review'),bodyHtml:renderEmployeeScreen('checks',await loadEmployee(deps.db,s.businessId),locale,takeFlash(req,reply),undefined,personOf(s))})));

  app.get('/app/assistant/activity',authed('assistant',async(s,req,locale)=>{
    const bid=parseBusinessId(s.businessId);if(!bid.ok)return missingPage(locale,t(locale,'assistantArea.activityEmpty'),{href:'/app/assistant',label:t(locale,'nav.assistant')});
    const pageNumber=Number((req.query as {page?:unknown}).page),only=activityShow((req.query as {show?:unknown}).show);
    const events=await withTenantTx(deps.db,bid.value,tx=>readAssistantActivity(tx,bid.value,{page:pageNumber,show:only}));
    return {title:t(locale,'assistantArea.activity'),bodyHtml:renderAssistantActivity(events,locale,only)};
  }));

  // ── Jury fixes K1–K4 (2026-12-07): ONE Reports page, one period, four sections (src/db/reports.ts, web/reports.ts) ──
  // The old views answer with their place on it: Sales (`range`), the assistant's "This month" (`view=assistant`),
  // "Getting started" (`view=setup`: it left Reports, its figures are these) and the Monthly report (its month).
  const reportsHref = (period: string, hash = '') => `${period === 'month' ? '/app/results' : `/app/results?period=${encodeURIComponent(period)}`}${hash}`;
  app.get('/app/results', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const query = req.query as { range?: unknown; period?: unknown; view?: unknown; month?: unknown };
    if (query.view === 'assistant' || query.view === 'setup') {
      const period = parsePeriod(query);
      return reply.redirect(reportsHref(period === 'bad' ? 'month' : period, query.view === 'assistant' ? '#assistant' : ''), 302);
    }
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.callNotFound();
    const asked = parsePeriod(query);
    const now = new Date();
    const read = await withTenantTx(deps.db, bid.value, async (tx) => {
      const frame = await monthFrame(tx, bid.value, now);
      // A month after the current one, before the workspace began, or not a period at all: the nearest one there is.
      const period: ReportPeriod = asked === 'bad' ? 'month' : asked === frame.current ? 'month'
        : isMonth(asked) && asked > frame.current ? 'month' : isMonth(asked) && asked < frame.first ? frame.first as ReportPeriod : asked;
      if (period !== asked || (query.range !== undefined && query.period === undefined)) return { redirect: period } as const;
      return { report: await loadReport(tx, bid.value, period, now) } as const;
    });
    if ('redirect' in read) return reply.redirect(reportsHref(read.redirect), 302);
    const report = read.report;
    const owner = personOf(s).isOwner;
    // The ad spend card keeps its own months, in the ad account's zone; an earlier month asks it for the same month.
    const adMonth = query.month ?? (isMonth(report.frame.period) ? report.frame.period : undefined);
    const bodyHtml = renderReport(report, locale, {
      owner, team: await seesTeamNow(s), flash: takeFlash(req, reply), setupDone: (setupState()?.next ?? null) === null,
      adSpend: await adSpendCard(s, locale, adMonth),
    });
    reply.header('cache-control', 'private, no-store');
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'nav.reports'), active: 'analytics', bodyHtml }));
  });

  /** Block 4.3's month page is a period of Reports now: its address (the monthly e-mail's link) answers with it. */
  const monthBack = (raw: unknown) => reportsHref(isMonth(raw) ? raw : 'month');
  app.get('/app/results/month', async (req, reply) => {
    if (!sessionOf(req)) return reply.redirect('/login');
    return reply.redirect(monthBack((req.query as Record<string, unknown>)['month']), 302);
  });
  /** The owner's minutes per reply (the design spec §2.1): 1–60, or empty to show no estimate. A refusal changes nothing. */
  app.post('/app/results/month/minutes', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    const period = parsePeriod({ period: b['period'] });
    const back = reportsHref(period === 'bad' ? 'month' : period, '#assistant');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !personOf(s).isOwner) return flashTo(reply, back, 'monthMail.flash.ownerOnly');
    const typed = readMinutesPerReply(b['minutes']);
    if (!typed.ok) return flashTo(reply, back, 'monthMail.flash.minutesInvalid');
    await withTenantTx(deps.db, bid.value, (tx) => saveMinutesPerReply(tx, bid.value, typed.minutes, personOf(s).id));
    return typed.minutes === null ? flashTo(reply, back, 'monthMail.flash.minutesCleared')
      : flashTo(reply, back, 'monthMail.flash.minutesSaved', { minutes: typed.minutes });
  });
  /**
   * The monthly e-mail on or off (the design spec §3.3), the owner's. `mail` is `on` or `off`; anything else can only be
   * a hand-made request: a 400, nothing changed, no notice.
   */
  app.post('/app/results/month/mail', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    // Jury fix S4 (2026-12-04): the switch is on Notifications now; it answers back there.
    const back = b['from'] === 'notifications' ? `${NOTIFICATIONS_SAVE}#monthly` : monthBack(b['month']);
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !personOf(s).isOwner) return flashTo(reply, back, 'monthMail.flash.ownerOnly');
    const mail = b['mail'];
    if (mail !== 'on' && mail !== 'off') return reply.code(400).type('text/plain; charset=utf-8').send('Bad request');
    await withTenantTx(deps.db, bid.value, (tx) => saveMonthMail(tx, bid.value, mail === 'on', personOf(s).id));
    return flashTo(reply, back, mail === 'on' ? 'monthMail.flash.mailOn' : 'monthMail.flash.mailOff');
  });

  // ── V2 · the calendar: a read-only list of dates already on record ─────────
  // Reached from Buyers. No writes, no job, no table: a view over the columns
  // that already hold a date. Follow-ups show only where the outreach area is on.
  // The owner's correction (2026-10-04) — one screen, the month and the list together. The old views'
  // addresses (?view=, ?at=, ?from=) answer with the same place on this screen, the day they meant chosen.
  const calendarPage = authed('calendar', async (s, req, locale, reply) => {
    const now = new Date();
    // The design pass — the week starts on the business's country's first day.
    const bid = parseBusinessId(s.businessId);
    const firstDay = bid.ok ? firstDayOfWeek(await withTenantTx(deps.db, bid.value, (tx) => businessCountry(tx, bid.value))) : 1;
    const ask = parseCalendarQuery(req.query, now, firstDay);
    const flash = takeFlash(req, reply);
    return `${flashBanner(flash)}${renderCalendar(await loadCalendar(deps.db, s.businessId, { ...ask, outreach: outreachShown() }, now), locale,
      { ask, now })}`;
  });
  app.get('/app/calendar', async (req, reply) => {
    const old = legacyCalendarAddress(req.query, new Date());
    if (old !== null) return reply.redirect(sessionOf(req) ? old : '/login');
    return calendarPage(req, reply);
  });

  /**
   * 0082 — the owner's own dates: put one on the calendar, or take it off
   * (archived, never deleted). Staff may too, as they may set closures (rule
   * 11): a date on the calendar is neither a price nor a go-live condition.
   */
  app.post('/app/calendar/entries', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/calendar');
    const r = readEntry((req.body ?? {}) as Record<string, unknown>, workspaceZone());
    if (!r.ok) {
      // Phase 7 — the calendar again, its add form open, the reason under the field and what was typed in it.
      const locale = localeOf(req);
      const kept = keptFrom(locale, `calendar.flash.${r.problem}`, (req.body ?? {}) as Record<string, unknown>);
      if (!kept) return flashTo(reply, '/app/calendar', `calendar.flash.${r.problem}` as MessageKey);
      const now = new Date();
      const firstDay = firstDayOfWeek(await withTenantTx(deps.db, bid.value, (tx) => businessCountry(tx, bid.value)));
      // Back on the day being added, when it is a day: the form sits beside it.
      const ask = parseCalendarQuery({ day: (req.body as Record<string, unknown> | undefined)?.['day'] }, now, firstDay);
      return sentBack(req, reply, 'calendar', renderCalendar(await loadCalendar(deps.db, s.businessId, { ...ask, outreach: outreachShown() }, now), locale,
        { ask, now, kept }));
    }
    const entry = r.entry;
    await withTenantTx(deps.db, bid.value, (tx) => addEntry(tx, bid.value, entry, personOf(s).id));
    // On the screen, the day it was added on chosen, so the owner sees it there.
    const added = dayKey(entry.startsAt, workspaceZone());
    return flashTo(reply, `/app/calendar?month=${added.slice(0, 7)}&day=${added}`, 'calendar.flash.added');
  });

  app.post('/app/calendar/entries/:id/remove', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { id: string }).id;
    if (!bid.ok || !UUID.test(id)) return flashTo(reply, '/app/calendar', 'calendar.flash.notFound');
    const gone = await withTenantTx(deps.db, bid.value, (tx) => removeEntry(tx, bid.value, id, personOf(s).id));
    return gone ? flashTo(reply, '/app/calendar', 'calendar.flash.removed', undefined, `/app/calendar/entries/${id}/restore`)
      : flashTo(reply, '/app/calendar', 'calendar.flash.notFound');
  });

  // Audit batch 3 (B13) — a promise kept, by the owner's (or staff's) word: off what is owed, ✓ on the calendar.
  app.post('/app/calendar/promises/:id/kept', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { id: string }).id;
    if (!bid.ok || !UUID.test(id)) return flashTo(reply, '/app/calendar', 'calendar.flash.notKept');
    const kept = await withTenantTx(deps.db, bid.value, (tx) => markPromiseKept(tx, bid.value, id, personOf(s).id));
    return flashTo(reply, '/app/calendar', kept ? 'calendar.flash.kept' : 'calendar.flash.notKept');
  });

  // Phase 5 — Undo, from the notice that followed taking a date off.
  app.post('/app/calendar/entries/:id/restore', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { id: string }).id;
    if (!bid.ok || !UUID.test(id)) return flashTo(reply, '/app/calendar', 'calendar.flash.notFound');
    const back = await withTenantTx(deps.db, bid.value, (tx) => restoreEntry(tx, bid.value, id));
    return flashTo(reply, '/app/calendar', back ? 'calendar.flash.restored' : 'calendar.flash.notFound');
  });

  // ── Block 4.4 — customers from a file (src/api/web/contactImportRoutes.ts), owner only ───────────────────────────
  contactImportScope(app, {
    db: deps.db,
    owner: async (req, reply) => {
      const s = await ownerOnly(req, reply, 'data_rights', '/app/customers');
      return s ? { businessId: s.businessId, actor: personOf(s).id } : null;
    },
    locale: localeOf,
    takeFlash,
    flashTo: (reply, path, key) => flashTo(reply, path, key),
    page,
    evict: (businessId) => facts.evict(businessId),
  });

  // Jury fix D3 — Getting started and Going live are ONE page now, in the assistant's area (docs/JURY-FIXES.md, the
  // Assistant-area map): the one list, Start, Stop and what waits on others. The old addresses answer with it.
  app.get('/app/get-started', movedPage(GO_LIVE_PATH));
  app.get('/app/assistant/permissions/ready', movedPage(GO_LIVE_PATH));
  /** What Go live draws besides the factory's facts: the one list (D1) and the waits that are not the owner's (D3). */
  async function goLiveExtras(s: OwnerSession, bid: BusinessId, locale: Locale): Promise<GoLiveExtras> {
    const list = await loadGoLiveList(deps.db, bid);
    const progress = setupState() ?? await withTenantTx(deps.db, bid, (tx) => setupProgress(tx, bid));
    // Block 4.4 — the four milestones, each when it was first reached (src/db/setupMilestones.ts).
    const milestones = await withTenantTx(deps.db, bid, (tx) => loadSetupMilestones(tx, bid));
    const approval = await withTenantTx(deps.db, bid, (tx) => approvalState(tx, bid)).catch(() => null);
    return {
      listHtml: renderGoLiveList({ list, viewer: personOf(s), names: progress?.names ?? [],
        milestones: { milestones, now: new Date(), canManage: personOf(s).isOwner } }, locale, assistantName(locale))
        + deeper('/app/results', t(locale, 'runbook.during.title')),
      listComplete: list.next === null,
      // Rule 73 — the operator approves each workspace's first connection: waiting while it is needed and not decided.
      approvalWaiting: approval !== null && approval.needed && approval.ask?.decision !== 'approved',
      // Meta's review is the installation's; the page says it only to a workspace that sells on Instagram or Messenger.
      metaReviewing: deps.metaReview != null && deps.metaReview.state !== 'approved',
      metaNotAsked: deps.metaReview?.state === 'not_submitted',
      contact: deps.legalContact ?? null,
    };
  }

  app.get('/app/onboarding/practice',movedPage('/app/assistant/practice#checklist'));
  app.get('/app/ready',movedPage('/app/assistant/practice#readiness'));

  // Phase 4b (audit F2 / F4) — the machine room, one door from Getting ready
  // and owner-only: credential shapes, the engine's own checks, the build.
  // G6 — and the installation's: it describes this deployment, not a
  // workspace, so only the owner of the installation's own workspace reaches
  // it. Anyone else is told there is no such page.
  // Rule 104 — the page is the LAST section of Settings › Channels now (`#technical`, folded, read-only); this
  // address answers with it, opened, for the same person as before and nobody else.
  app.get('/app/settings/channels/technical', {
    preHandler: async (req, reply) => {
      const s = sessionOf(req);
      if (s && s.businessId !== deps.businessId) return reply.callNotFound();
    },
  }, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', GO_LIVE_PATH);
    if (!s) return reply;
    return reply.redirect(`${CHANNELS_HOME}?open=technical#technical`, 302);
  });
  // Jury fix B11 (0262) — what customers cost, every workspace, one UTC month: the technical details' reader only.
  app.get(COSTS_PAGE, {
    preHandler: async (req, reply) => {
      const s = sessionOf(req);
      if (s && s.businessId !== deps.businessId) return reply.callNotFound();
    },
  }, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', GO_LIVE_PATH);
    if (!s) return reply;
    if (!technicalFor(s)) return reply.callNotFound();
    const now = new Date();
    const raw = (req.query as { month?: unknown } | undefined)?.month;
    const start = monthStart(typeof raw === 'string' ? raw : null, now);
    if (!start) return reply.redirect(COSTS_PAGE, 302);
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'b11.title'), active: 'settings',
      bodyHtml: renderCostsPage(locale, start, await loadCostReport(deps.db, start), now, deps.businessId) }));
  });
  /** Who the technical details are for: the owner of the installation's own workspace. */
  function technicalFor(s: OwnerSession): boolean {
    return s.businessId === deps.businessId && mayDo(personOf(s), 'messaging_activation');
  }
  async function technicalParts(s: OwnerSession) {
    // M17.1: which build is running — owner-authenticated only, never on /health.
    const deployment = readDeployment(process.env, new Date(), process.uptime());
    // M17.2: go-live preparation status. Reads shapes only — never a value, and
    // never contacts Meta, so opening this page can switch nothing on.
    const meta = checkMetaReadiness({
      values: {
        accessToken: process.env['META_WHATSAPP_ACCESS_TOKEN'],
        phoneNumberId: process.env['META_WHATSAPP_PHONE_NUMBER_ID'],
        businessAccountId: process.env['META_WHATSAPP_BUSINESS_ACCOUNT_ID'],
        appSecret: process.env['META_APP_SECRET'],
        verifyToken: process.env['WEBHOOK_VERIFY_TOKEN'],
        graphVersion: process.env['META_GRAPH_API_VERSION'] ?? 'v23.0',
      },
      provider: deps.provider,
      ...(await (async () => {
        // D7 — connected AND started: the page said "Live" on the strength of
        // the wire alone, while every send was refused for want of the decision.
        const ch = (await loadChannels(deps.db, s.businessId, whatsappConfigured)).whatsapp;
        return { channelStatus: ch.status, activated: ch.activated };
      })()),
    });
    // M20.5: invariant violations on this factory's REAL rows are an engine
    // defect, so they surface here — beside the build version — and nowhere the
    // owner is asked to act. The findings from the same run stay in My factory.
    const rehearsal = await loadFactoryRehearsal(deps.db, s.businessId);
    // M29 follow-up — price rules the old importer fabricated. Operator-only:
    // the owner cannot fix it and did not cause it. Zero on any factory
    // provisioned after M29, which is the point.
    const unauthored = await countUnauthoredPriceRules(deps.db, s.businessId);
    return { deployment, meta, rehearsal, templateState: deps.templateState ?? 'none', unauthoredPriceRules: unauthored };
  }

  // Phase 4 — Getting ready's answers are the owner's: each one is a
  // condition for going live, and going live is the owner's call.
  app.post('/app/onboarding/attest', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', GO_LIVE_PATH);
    if (!s) return reply;
    const which = String((req.body as { which?: string } | undefined)?.which ?? '') as AttestKey;
    // Phase 9 — backup_tested and secrets_rotated are the operator's
    // (tools/installation-checks.mjs), never an owner's tick.
    if (!(which in ({ owner_ready: 1, claims_reviewed: 1 } as Record<string, number>))) {
      return reply.redirect(GO_LIVE_PATH, 302);   // nothing was confirmed, so nothing says so
    }
    await attest(deps.db, s.businessId, which);
    // Jury fix D7 — "None of these" on Promises and words comes back there.
    const back = which === 'claims_reviewed' && (req.body as { from?: unknown } | undefined)?.from === 'promises' ? `${BUSINESS_SCREEN_PATH.promises}#certs` : GO_LIVE_PATH;
    return flashTo(reply, back, 'pilot.flash.attested');
  });

  // The assistant's name, confirmed before she can be switched on. Its own
  // route rather than a branch of /attest: this one carries an answer, and the
  // attest route exists precisely because those items have no answer to carry.
  app.post('/app/onboarding/assistant-name', async (req, reply) => {
    // Phase 9 (V1-420) — confirmed on the assistant's Name screen, it comes back there.
    const to = (req.body as { from?: unknown } | undefined)?.from === 'employee' ? NAME_HOME : GO_LIVE_PATH;
    const s = await ownerOnly(req, reply, 'messaging_activation', to);
    if (!s) return reply;
    const raw = String((req.body as { name?: string } | undefined)?.name ?? '');
    const r = await nameAssistant(deps.db, s.businessId, raw, personOf(s).id);
    if (!r.ok) return flashTo(reply, to, `pilot.assistant.problem.${r.problem}` as MessageKey);
    // Confirming is what makes the name SHOWN (chosenName), so the cached
    // "no name yet" must go now, not a minute from now.
    facts.evict(s.businessId);
    return flashTo(reply, to, 'pilot.flash.attested');
  });

  app.post('/app/onboarding/validate', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', GO_LIVE_PATH);
    if (!s) return reply;
    const r = await runValidation(deps.db, s.businessId);
    return flashTo(reply, GO_LIVE_PATH, 'pilot.flash.validated', { pass: r.pass, total: r.total });
  });

  // ── M11.1 Business Profile & Owner Settings (owner-authenticated only) ─────
  /**
   * THE GUIDED PATH — the five setup steps in order, each with where it
   * stands, its door, and its video (`guide.ts`). Anyone signed in may read it;
   * each door leads where the step is done, and that page decides who may.
   */
  // The guide's videos and their captions: only names the folder holds, of the one shape.
  app.get('/assets/guide/:file', async (req, reply) => {
    const found = guideFileAt((req.params as { file: string }).file);
    if (!found) return reply.callNotFound();
    return reply.header('cache-control', 'public, max-age=86400').header('x-content-type-options', 'nosniff')
      .type(found.type).send(found.body);
  });

  /**
   * THE WARMTH RUN (2026-10-03), phase 1 — Settings: a short menu of two rows,
   * My business and Setup, each with where it stands, and Log out at its foot.
   * Log out left the rail; this is where it lives now.
   */
  // THE ADVISOR (the advisor batch, 2026-10-06; docs/ADVISOR-GROUNDING.md). Its routes are given these five
  // things and nothing more: who asks, their language, the shell, the advisor's read-only pool and the model
  // that words its facts. No sender, queue or setting is within their reach (advisor.ts;
  // tests/parity/advisor-build.test.ts holds the line).
  const advisorIO: AdvisorIO = {
    viewer: (req) => { const s = sessionOf(req); return s ? { businessId: s.businessId, viewerId: personOf(s).id, name: ownName(s.person, businessName()) } : null; },
    locale: (req) => localeOf(req),
    page: (req, o) => page(req, o),
    db: deps.advisorDb ?? null,
    model: deps.advisorModel ?? null,
    // A4 — its metering: the day's allowance, asked before a question reaches the model, and what the question used,
    // written on the workspace's ledger. Two narrow ports on the app's pool: an answer, and one write of usage.
    // H3 (jury fix, 0258) — Copilot's OWN allowance, apart from the one the assistant needs to answer customers.
    allowanceUsed: (businessId) => copilotAllowanceFor(deps.db, businessId).then((a) => a.used),
    allowance: (businessId) => copilotAllowanceFor(deps.db, businessId).then((a) => ({ left: a.left, cap: a.cap }), () => null),
    spent: (businessId, u) => recordSpendAlone(deps.db, businessId, u, { turn: false, copilot: true }),
    // H5 (jury fix) — one Copilot: a question its records do not know is asked of Help's guides.
    ...(deps.advisorModel ? { help: helpForCopilot(deps.advisorModel) } : {}),
    // 0130 — the advisor's memory: a narrow port (keep, open, forget), never a writable pool.
    memory: deps.advisorMemory ?? null,
    processor: (locale) => processorLabel(legalFacts.processor, locale),
    provider: deps.advisorProvider ?? null,
    flashTo: (reply, path, key, params) => flashTo(reply, path, key, params),
    takeFlash: (req, reply) => takeFlash(req, reply),
  };
  advisorRoutes(app, advisorIO);
  // Block 6.1 — the "?" on every page: its guides, a question the advisor's model answers from them (metered by the
  // advisor's own two ports), and "Write to us" by the operator's mail (helpPanel.ts).
  helpRoutes(app, {
    viewer: (req) => {
      const s = sessionOf(req); if (!s) return null;
      const p = personOf(s);
      return { businessId: s.businessId, personId: p.id, role: p.isOwner ? 'owner' : p.kind === 'accountant' ? 'accountant' : 'staff' };
    },
    locale: (req) => localeOf(req),
    page: (req, o) => page(req, o),
    model: deps.advisorModel ?? null,
    allowanceUsed: advisorIO.allowanceUsed,
    spent: advisorIO.spent,
    write: deps.systemMail
      ? (businessId, r) => notifyOperatorOfHelpRequest({ db: deps.db, mail: deps.systemMail! }, deps.businessId, businessId, r)
      : null,
    flashTo: (reply, path, key, params) => flashTo(reply, path, key, params),
    takeFlash: (req, reply) => takeFlash(req, reply),
  });
  conversationAdvisorRoutes(app, {
    ...advisorIO, renderCopilotPanel, ...(deps.suggestReply ? { suggest: deps.suggestReply } : {}),
    viewer: (req) => { const s = sessionOf(req); return s && personOf(s).kind !== 'accountant' ? advisorIO.viewer(req) : null; },
  });
  // 0130 — Settings → Your data → the advisor's history: each person's own switch and download; the owner's
  // workspace switch and delete-without-reading (src/api/web/advisorHistory.ts). The same narrow port.
  advisorHistoryRoutes(app, {
    viewer: (req) => { const s = sessionOf(req); if (!s) return null; const p = personOf(s); return { businessId: s.businessId, personId: p.id, isOwner: p.isOwner }; },
    locale: (req) => localeOf(req),
    page: (req, o) => page(req, o),
    memory: deps.advisorMemory ?? null,
    processor: (locale) => processorLabel(legalFacts.processor, locale),
    flashTo: (reply, path, key, params) => flashTo(reply, path, key, params),
    takeFlash: (req, reply) => takeFlash(req, reply),
    dialect: (locale) => show.csvDialectFor(locale),
  });
  /**
   * Jury fixes, S1 — the facts behind the Settings menu's marks, read fresh for this person. A failed read draws the
   * menu without marks rather than with wrong ones.
   */
  const settingsMenuFacts = async (s: OwnerSession): Promise<SettingsMenuFacts | null> => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return null;
    try {
      const who = personOf(s);
      const [facts, ways, phones] = await Promise.all([
        withTenantTx(deps.db, bid.value, (tx) => settingsFacts(tx, bid.value)),
        loadAlertWays(deps.db, s.businessId, who.id, whatsappApproved()),
        loadPhoneAlerts(deps.db, s.businessId, phonePerson(s), deps.push ?? null),
      ]);
      const reach = !!ways && (!!ways.email || ways.whatsapp === 'open' || ways.whatsapp === 'early');
      // The Books rows' marks: the same three steps Books › Overview's setup card reads (null where it cannot be read).
      const books = await booksSetupOf(bid.value).then((b) => ({
        country: isBooksCountry(b.country), opening: !!b.start && b.years > 0 && b.opening !== false, accounts: b.accounts,
      })).catch(() => null);
      return { ...facts, alertsReach: reach || phones.phones.length > 0, named: who.name.trim() !== '', books };
    } catch { return null; }
  };
  const settingsIndexBody = async (s: OwnerSession, req: FastifyRequest, reply: FastifyReply, locale: Locale): Promise<string> =>
    renderSettingsIndex(locale, takeFlash(req, reply), personOf(s), await settingsMenuFacts(s),
      String((req.query as { q?: unknown } | undefined)?.q ?? ''));
  app.get('/app/settings', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'nav.settings'),active:'settings',bodyHtml:await settingsIndexBody(s,req,reply,locale)}));
  });
  // Jury fix E8: one page for everything that is not a channel. A team member and the accountant are sent away, as
  // from any other owner-only Settings page.
  app.get(APPS_PAGE, authed('settings', async (_s, _req, locale) => ({ title: t(locale, 'side.apps'), bodyHtml: renderAppsPage(locale) })));
  // Rule 104: the older group addresses show the one Settings menu page.
  app.get('/app/settings/personal', authed('settings',async (s,req,locale,reply)=>({title:t(locale,'nav.settings'),bodyHtml:await settingsIndexBody(s,req,reply,locale)})));
  // Rule 104 — the language is ONE select on You › Account (`#language`), saved with that page's Save. The older
  // address answers with it; `/locale?set=` still switches for anything that learned it as a link.
  app.get('/app/settings/personal/language', movedPage('/app/settings/personal/account#language'));
  // The design pass (UI-PASS 7) — the business profile, on its own page.
  // ── G5b Alerts on your phone: anyone signed in turns them on for their own phone ──
  const phonePerson = (s: OwnerSession): string | null => {
    const id = personOf(s).id;
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
  };
  // The warmth run, phase 8 — the page is Notifications: what reaches anyone
  // outside Nomi, how it reaches this person (their own choice, 0124), and the phones.
  const whatsappApproved = (): boolean => deps.metaReview?.state === 'approved';
  // Phase 9 (w4-settings-a-10) — opened from the channels screen's card, its way back leads there.
  // Rule 104 — the page as it is drawn, and as a refused Save is sent back (what was typed kept, the reason under its field).
  const notificationsView = async (s: OwnerSession) => ({
    ...await loadPhoneAlerts(deps.db, s.businessId, phonePerson(s), deps.push ?? null),
    ways: await loadAlertWays(deps.db, s.businessId, personOf(s).id, whatsappApproved()),
  });
  const notificationsBody = async (s: OwnerSession, req: FastifyRequest, reply: FastifyReply, locale: Locale,
    kept?: AlertsKept & { readonly phone?: string; readonly phoneBad?: boolean }): Promise<string> => {
    const number = await loadChannels(deps.db, s.businessId, whatsappConfigured, deps.templateState ?? 'none', hostChannels(s.businessId).number);
    const view = await notificationsView(s);
    // Jury fix S4 (2026-12-04): the monthly e-mail's switch lives here now (the owner's).
    const bidM = parseBusinessId(s.businessId);
    const monthMail = personOf(s).isOwner && bidM.ok ? { on: (await withTenantTx(deps.db, bidM.value, (tx) => sql<{ off: boolean }>`
      select month_report_mail_off_at is not null as off from businesses where id = ${bidM.value}::uuid`.execute(tx))).rows[0]?.off !== true,
      email: view.ways?.email ?? null } : undefined;
    return renderPhoneAlerts(view, locale, takeFlash(req, reply), { ...(monthMail ? { monthMail } : {}),
      numberHtml: notificationNumberSection(number, locale, personOf(s), kept?.phone === undefined ? undefined : { phone: kept.phone, invalid: kept.phoneBad === true }),
      numberIsField: personOf(s).isOwner, ...(kept ? { kept } : {}),
    });
  };
  app.get(NOTIFICATIONS_SAVE, authed('settings', async (s, req, locale, reply) => ({
    title: t(locale, 'alerts.title'), bodyHtml: await notificationsBody(s, req, reply, locale),
  })));
  /**
   * Rule 104 — Notifications' ONE Save: the way, the morning summary with its quiet hours, and the notification
   * number. Everything sent is checked first; a refusal sends the page back with what was typed and the reason under
   * its field, and nothing is saved. Then the existing saves, each only for what was on the form and changed: the
   * way a person did not change is not written (so the owner's default stays "the default"), and the number is the
   * owner's alone, as its own route holds it.
   */
  app.post(NOTIFICATIONS_SAVE, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const bid = parseBusinessId(s.businessId);
    const isOwner = personOf(s).isOwner;
    const morningSent = isOwner && b['morning'] === '1';
    const quiet = morningSent ? parseQuietHours(b['quietFrom'], b['quietUntil']) : null;
    const phoneSent = isOwner && mayDo(personOf(s), 'messaging_activation') && typeof b['phone'] === 'string';
    const phone = phoneSent ? validateOwnerPhone(String(b['phone'])) : null;
    const quietBad = morningSent && !quiet, phoneBad = phone !== null && !phone.ok;
    if (!bid.ok) return flashTo(reply, NOTIFICATIONS_SAVE, 'alerts.flash.bad');
    if (quietBad || phoneBad) {
      const body = await notificationsBody(s, req, reply, locale, {
        ...(typeof b['channel'] === 'string' ? { channel: b['channel'] } : {}),
        ...(morningSent ? { morningOn: b['on'] === '1', quietFrom: String(b['quietFrom'] ?? ''), quietUntil: String(b['quietUntil'] ?? ''), quietBad } : {}),
        ...(phoneSent ? { phone: String(b['phone']), phoneBad } : {}),
      });
      return reply.code(422).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'alerts.title'), active: 'settings', bodyHtml: body }));
    }
    // The way: written only when the person chose another than the one in use.
    let wayBad = false;
    if (typeof b['channel'] === 'string') {
      const view = await notificationsView(s);
      if (view.ways && alertWayNow(view.ways, view) !== b['channel']) {
        wayBad = (await chooseAlertWay(deps.db, s.businessId, personOf(s).id, b['channel'], { approved: whatsappApproved(), pushOn: Boolean(deps.push) })) === null;
      }
    }
    let morningFailed = false;
    if (morningSent && quiet) {
      morningFailed = !(await withTenantTx(deps.db, bid.value, (tx) =>
        saveMorningSetting(tx, bid.value, { on: b['on'] === '1', quietFrom: quiet.from, quietUntil: quiet.until })).catch(() => false));
    }
    if (phone?.ok) {
      const current = (await loadChannels(deps.db, s.businessId, whatsappConfigured)).ownerPhone;
      if ((current ?? '') !== (phone.value ?? '')) await saveOwnerPhone(deps.db, s.businessId, String(b['phone']), personOf(s).id);
    }
    return flashTo(reply, NOTIFICATIONS_SAVE, wayBad ? 'alerts.flash.wayBad' : morningFailed ? 'alerts.flash.morningBad' : 'set.flash.saved');
  });
  app.post('/app/settings/alerts/channel', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const way = await chooseAlertWay(deps.db, s.businessId, personOf(s).id, b['channel'],
      { approved: whatsappApproved(), pushOn: Boolean(deps.push) });
    return flashTo(reply, alertsFrom(b['from']) === 'channels' ? '/app/settings/alerts?from=channels' : '/app/settings/alerts',
      way ? 'alerts.flash.way' : 'alerts.flash.wayBad');
  });
  /**
   * Phase 2a (0150) — the owner's morning summary: on or off, and the quiet hours (both or neither, never the same
   * hour twice). The owner's own: a colleague's form is never drawn, and a colleague's post changes nothing.
   */
  app.post('/app/settings/alerts/morning', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const quiet = parseQuietHours(b['quietFrom'], b['quietUntil']);
    const bid = parseBusinessId(s.businessId);
    if (!quiet || !bid.ok || !personOf(s).isOwner) return flashTo(reply, '/app/settings/alerts#morning', 'alerts.flash.morningBad');
    const ok = await withTenantTx(deps.db, bid.value, (tx) =>
      saveMorningSetting(tx, bid.value, { on: b['on'] === '1', quietFrom: quiet.from, quietUntil: quiet.until })).catch(() => false);
    return flashTo(reply, '/app/settings/alerts#morning', ok ? 'alerts.flash.morning' : 'alerts.flash.morningBad');
  });
  app.post('/app/settings/alerts/phone', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const ok = deps.push ? await addPhone(deps.db, s.businessId, phonePerson(s), String(b['subscription'] ?? ''), String(b['device'] ?? '')) : false;
    return flashTo(reply, '/app/settings/alerts', ok ? 'alerts.flash.on' : 'alerts.flash.bad');
  });
  app.post('/app/settings/alerts/phone/:id/remove', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const ok = await removePhone(deps.db, s.businessId, phonePerson(s), (req.params as { id: string }).id);
    return flashTo(reply, '/app/settings/alerts', ok ? 'alerts.flash.removed' : 'alerts.flash.bad');
  });
  app.post('/app/settings/alerts/test', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const n = deps.push ? await testPhones(deps.db, s.businessId, phonePerson(s), deps.push, localeOf(req)) : 0;
    return flashTo(reply, '/app/settings/alerts', n > 0 ? 'alerts.flash.tested' : 'alerts.flash.testNone');
  });

  /**
   * Rule 104 — Business profile as it is drawn: the profile and, as its last section, the kind, the country and the
   * website. `o` is a refused save: what was typed, and each refusal under its field.
   */
  const profileBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, o: {
    readonly draft?: Parameters<typeof renderProfile>[3]; readonly errors?: Parameters<typeof renderProfile>[4];
    readonly ids?: Parameters<typeof renderProfile>[8]; readonly kind?: { readonly view: BusinessKindView; readonly kept: Kept | null };
  } = {}, part: ProfilePart = 'main'): Promise<string> =>
    renderProfile(await loadBusinessProfile(deps.db, s.businessId), locale, flash, o.draft ?? {}, o.errors ?? {}, null, null, personOf(s), o.ids ?? {},
      o.kind ?? { view: await loadBusinessKind(deps.db, s.businessId) }, part);
  app.get(PROFILE_PAGE, authed('settings', async (s, req, locale, reply) => ({
    title: t(locale, 'settingsArea.profile'),
    bodyHtml: await profileBody(s, locale, takeFlash(req, reply)),
  })));
  // Jury fix S5 (2026-12-04) — the profile's two later parts, each with its own Save (sent to the same POST).
  app.get(PROFILE_DETAILS_PAGE, authed('settings', async (s, req, locale, reply) => ({
    title: t(locale, 'profile.details'),
    bodyHtml: await profileBody(s, locale, takeFlash(req, reply), {}, 'details'),
  })));
  app.get(PROFILE_CONTACT_PAGE, authed('settings', async (s, req, locale, reply) => ({
    title: t(locale, 'profile.contact'),
    bodyHtml: await profileBody(s, locale, takeFlash(req, reply), {}, 'contact'),
  })));
  /**
   * Rule 104 — the page's ONE Save: the profile, the legal identifiers (the owner's, where they are asked) and the
   * kind, country and website, in one submission. Everything is validated first; then the save functions that were
   * always there are called, each keeping its own rule. A refusal returns the page with everything typed kept and
   * the refusal under its field. Working hours are not on this page (Hours and closures): they are left as stored.
   */
  app.post(PROFILE_PAGE, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const stored = await loadBusinessProfile(deps.db, s.businessId);
    // Jury fix S5 — the profile is drawn in three parts, each a form of its own: a field a part does not carry is
    // left as it is stored, never cleared by omission. The languages travel with the main part.
    const part: ProfilePart = b['part'] === 'details' || b['part'] === 'contact' ? b['part'] : 'main';
    const sent = (k: string, was: string | null): string => (typeof b[k] === 'string' ? String(b[k]) : was ?? '');
    const input = {
      name: sent('name', stored.name), description: sent('description', stored.description),
      location: sent('location', stored.location), workingHours: stored.workingHours ?? '',
      contactEmail: sent('contact_email', stored.contactEmail), contactPhone: sent('contact_phone', stored.contactPhone),
      languagesServed: part === 'main' ? SERVED_LANGUAGES.filter((l) => b[`lang_${l}`] !== undefined) : stored.languagesServed,
      // 0133 — only when the form carries it: a form without the field leaves the address as it is.
      ...(typeof b['postal_address'] === 'string' ? { postalAddress: b['postal_address'] } : {}),
    };
    // The identifiers are the owner's (`business_identifiers`), and only where the page asks them.
    const idsSent = mayDo(personOf(s), 'business_identifiers') && !!stored.identifiers && typeof b['ice'] === 'string';
    const idsInput = { ice: String(b['ice'] ?? ''), taxId: String(b['tax_id'] ?? ''), rc: String(b['rc'] ?? ''), rcCourt: String(b['rc_court'] ?? '') };
    // The kind, country and website: an answer to save only when one of the three was changed.
    const kindNow = await loadBusinessKind(deps.db, s.businessId);
    const kindSent = typeof b['kind'] === 'string' || typeof b['country'] === 'string' || typeof b['website'] === 'string';
    const typedKind = { kind: sent('kind', kindNow.kind), country: sent('country', kindNow.country), website: sent('website', kindNow.website) };
    const kindChanged = kindSent && !businessKindUnchanged(kindNow, typedKind);

    const profile = validateProfile(input);
    const ids = idsSent ? validateIdentifiers(idsInput) : null;
    const kindProblem = kindChanged ? businessKindProblem(typedKind) : null;
    if (!profile.ok || (ids !== null && !ids.ok) || kindProblem) {
      // A refusal comes back on the part that holds the field that was wrong (an older form sent every field at once).
      const e = profile.ok ? {} : profile.errors;
      // The country is asked on the main part; the kind and website on the details part.
      const refusedPart: ProfilePart = kindProblem === 'country' ? 'main' : kindProblem || (ids !== null && !ids.ok) || e.name ? 'details'
        : e.description || e.location ? 'main' : e.contactEmail || e.contactPhone || e.postalAddress ? 'contact' : part;
      return sentBack(req, reply, 'settings', await profileBody(s, locale, saidFlash(locale, 'settings.flash.profileFix'), {
        draft: {
          name: input.name, description: input.description, location: input.location,
          contactEmail: input.contactEmail, contactPhone: input.contactPhone, languagesServed: input.languagesServed,
          ...(input.postalAddress !== undefined ? { postalAddress: input.postalAddress } : {}),
        },
        errors: profile.ok ? {} : profile.errors,
        ...(idsSent ? { ids: { draft: idsInput, errors: ids !== null && !ids.ok ? ids.errors : {} } } : {}),
        kind: {
          view: kindSent ? { kind: typedKind.kind || null, country: typedKind.country || null, website: typedKind.website } : kindNow,
          kept: kindProblem ? keptFrom(locale, `business.kind.bad.${kindProblem}`, typedKind) : null,
        },
      }, refusedPart));
    }
    const saved = await saveBusinessProfile(deps.db, s.businessId, input, personOf(s).id);
    if (idsSent) await saveIdentifiers(deps.db, s.businessId, idsInput, personOf(s).id);
    if (kindChanged) await saveBusinessKind(deps.db, s.businessId, typedKind, personOf(s).id);
    facts.evict(s.businessId);   // D — a complete profile is a setup step done; the country decides how an amount is written
    return flashTo(reply, PROFILE_PART_PAGE[part], saved.code === 'saved' ? 'settings.flash.profileSaved' : 'settings.flash.profileFix');
  });
  // ── A2 · what kind of business this is ────────────────────────────────────
  // Sign-up asks once; this is where she changes it, and where a workspace made
  // before sign-up asked gives the answer for the first time.
  app.get('/app/settings/business', authed('settings', async (s,req,locale,reply) => ({title:t(locale,'nav.settings'),bodyHtml:await settingsIndexBody(s,req,reply,locale)})));
  app.post('/app/settings/business', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const typed = { kind: String(b['kind'] ?? ''), country: String(b['country'] ?? ''), website: String(b['website'] ?? '') };
    // Phase 9 (w4-settings-a-11) — a refused answer is sent back with the three kept and the wrong one marked.
    const problem = businessKindProblem(typed);
    const kept = problem ? keptFrom(localeOf(req), `business.kind.bad.${problem}`, typed) : null;
    if (kept) {
      return sentBack(req, reply, 'settings', await profileBody(s, localeOf(req), null,
        { kind: { view: { kind: typed.kind || null, country: typed.country || null, website: typed.website }, kept } },
        // Jury fix S5: the country is one of the profile's three questions; the kind and the website are on "details".
        problem === 'country' ? 'main' : 'details'));
    }
    const r = await saveBusinessKind(deps.db, s.businessId, typed, personOf(s).id);
    facts.evict(s.businessId);   // Phase 9 (V1-009) — the country decides how an amount is written on every page
    return flashTo(reply, PROFILE_DETAILS_PAGE, r === 'saved' ? 'business.kind.saved' : 'business.kind.invalid');
  });

  // ── M37.5 · the words she may never say ───────────────────────────────────
  // Reached from settings. Without this surface the guard would be M35 again:
  // something buyers are subject to that no owner can configure.
  // The settings overhaul (rule 104) — a section of Settings › Assistant › Promises and words (`WORDS`); the page's
  // older address is sent there (SETTINGS_MOVES).
  app.post('/app/settings/forbidden', async (req, reply) => {
    const sess = sessionOf(req);
    if (!sess) return reply.redirect('/login');
    const locale = localeOf(req);
    const body = (req.body ?? {}) as { term?: string; note?: string };
    const r = await addForbidden(deps.db, sess.businessId, String(body.term ?? ''), String(body.note ?? ''));
    const kept = keptFrom(locale, `forbidden.flash.${r.code}`, body);
    if (kept) return sentBack(req, reply, 'settings', await promisesBody(sess, locale, null, kept));
    return flashTo(reply, WORDS, `forbidden.flash.${r.code}` as MessageKey);
  });

  // M43b — the rate SHE will honour. Never a live rate she did not approve.
  /** Rule 104 — Currency as it is drawn: the selling currency and the rate, one page. */
  const currencyBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, kept: Kept | null = null): Promise<string> =>
    renderCurrency(await loadRates(deps.db, s.businessId), await loadCurrencyChoice(deps.db, s.businessId), locale, flash, personOf(s), kept);
  app.get(CURRENCY_PAGE, authed('settings', async (sess, req, locale, reply) => ({
    title: t(locale, 'settingsArea.currency'), bodyHtml: await currencyBody(sess, locale, takeFlash(req, reply)) })));
  /**
   * Rule 104 — the page's ONE Save: the currency (the owner's, only until the first price: `saveCurrency` decides)
   * and the rate (`setRate`, which validates and INSERTS). A rate typed in the same Save that changes the currency
   * was typed for the old pair: the currency is saved, the rate is not, and the notice says so.
   */
  app.post(CURRENCY_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', CURRENCY_PAGE);
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const raw = String(b['rate'] ?? '').trim();
    const before = await loadCurrencyChoice(deps.db, s.businessId);
    const wanted = typeof b['currency'] === 'string' ? b['currency'].trim().toUpperCase() : '';
    if (wanted !== '' && before !== null && wanted !== before.currency) {
      const c = await saveCurrency(deps.db, s.businessId, wanted);
      if (c !== 'saved') return flashTo(reply, CURRENCY_PAGE, c === 'fixed' ? 'settings.flash.currencyFixed' : 'settings.flash.currencyInvalid');
      facts.evict(s.businessId);
      return flashTo(reply, CURRENCY_PAGE, raw === '' ? 'ws.flash.saved' : 'ws.flash.rateAgain');
    }
    if (raw === '') return flashTo(reply, CURRENCY_PAGE, 'ws.flash.saved');
    const r = await setRate(deps.db, s.businessId, raw, new Date());
    if (r.code === 'set') return flashTo(reply, CURRENCY_PAGE, 'rate.flash.set', { rate: r.rate.rate, from: r.rate.from, to: r.rate.to });
    const kept = keptFrom(locale, `rate.flash.${r.code}`, { rate: raw });
    if (kept) return sentBack(req, reply, 'settings', await currencyBody(s, locale, null, kept));
    return flashTo(reply, CURRENCY_PAGE, `rate.flash.${r.code}` as MessageKey);
  });

  app.post('/app/settings/rate', async (req, reply) => {
    // Phase 4 — the rate she honours converts every price: money, hers.
    const s = await ownerOnly(req, reply, 'price_rules', '/app/settings/rate');
    if (!s) return reply;
    const locale = localeOf(req);
    const raw = (req.body as { rate?: string } | undefined)?.rate ?? null;
    const r = await setRate(deps.db, s.businessId, raw, new Date());
    if (r.code === 'set') return flashTo(reply, '/app/settings/rate', 'rate.flash.set', { rate: r.rate.rate, from: r.rate.from, to: r.rate.to });
    const kept = keptFrom(locale, `rate.flash.${r.code}`, { rate: raw ?? '' });
    if (kept) return sentBack(req, reply, 'settings', await currencyBody(s, locale, null, kept));
    return flashTo(reply, '/app/settings/rate', `rate.flash.${r.code}` as MessageKey);
  });

  // M44 — the days her factory is shut. She states them; nothing is assumed.
  /** Rule 104 — Hours and closures as it is drawn: the closed days, then the working hours and the time zone. */
  const hoursBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, kept: Kept | null = null,
    hours: Parameters<typeof renderHours>[4] = null, part: Parameters<typeof renderHours>[5] = 'main'): Promise<string> =>
    renderHours({ workingHours: (await loadBusinessProfile(deps.db, s.businessId)).workingHours, zone: await loadZoneChoice(deps.db, s.businessId),
      closures: (await loadClosures(deps.db, s.businessId)).closures }, locale, flash, kept, hours, part);
  app.get(HOURS_PAGE, authed('settings', async (sess, req, locale, reply) => ({
    title: t(locale, 'settingsArea.hours'), bodyHtml: await hoursBody(sess, locale, takeFlash(req, reply)) })));
  // Jury fix S5 (2026-12-04): "Add a holiday", a page of its own.
  app.get(HOLIDAY_PAGE, authed('settings', async (sess, req, locale, reply) => ({
    title: t(locale, 'hours.holiday.add'), bodyHtml: await hoursBody(sess, locale, takeFlash(req, reply), null, null, 'holiday') })));
  /**
   * Rule 104 — the page's ONE Save: the working hours and the time zone, which have their one home here. Both are
   * checked first; then the working hours are saved with the profile's own save (the rest of the profile as it is
   * stored, the postal address untouched) and the zone with its own.
   */
  app.post(HOURS_PAGE, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const p = await loadBusinessProfile(deps.db, s.businessId);
    // Jury fix S4 (2026-12-04): the week, day by day, written as the one line the assistant reads (core/owner/week.ts).
    // A tab opened before the week may still send the line as typed.
    let typed = String(b['working_hours'] ?? '');
    if (b['week'] !== undefined) {
      const w = weekFromForm(b);
      if (!w.ok) {
        return sentBack(req, reply, 'settings', await hoursBody(s, locale, null, null,
          { error: t(locale, 'hours.bad', { day: dayName(locale, w.day) }) }));
      }
      typed = weekText(w.week);
    }
    const input = {
      name: p.name, description: p.description ?? '', location: p.location ?? '', workingHours: typed,
      contactEmail: p.contactEmail ?? '', contactPhone: p.contactPhone ?? '', languagesServed: p.languagesServed,
    };
    const v = validateProfile(input);
    if (!v.ok && v.errors.workingHours) {
      return sentBack(req, reply, 'settings', await hoursBody(s, locale, null, null,
        { typed, error: t(locale, `settings.err.${v.errors.workingHours}` as MessageKey, { n: 200 }) }));
    }
    // Something else in the stored profile no longer passes: it is fixed where it is drawn.
    if (!v.ok) return flashTo(reply, PROFILE_PAGE, 'settings.flash.profileFix');
    const zone = typeof b['zone'] === 'string' && b['zone'] !== '' ? b['zone'] : null;
    if (zone !== null && !isZone(zone)) return flashTo(reply, HOURS_PAGE, 'settings.flash.zoneInvalid');
    if (typed.trim() !== (p.workingHours ?? '')) await saveBusinessProfile(deps.db, s.businessId, input, personOf(s).id);
    if (zone !== null && (await saveZone(deps.db, s.businessId, zone)) !== 'saved') return flashTo(reply, HOURS_PAGE, 'settings.flash.zoneInvalid');
    facts.evict(s.businessId);
    return flashTo(reply, HOURS_PAGE, 'ws.flash.saved');
  });

  app.post('/app/settings/closures', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    // The warmth run, phase 9 (V1-008) — each date arrives as day, month and year; put together, validated as before.
    // Jury fix S4 (2026-12-04): "Add a holiday" sends one date and a count of days; the last day is counted from them.
    const from = closureDateField(b, 'from');
    const days = Number(asciiDigits(String(b['days'] ?? '')).trim());
    if (b['days'] !== undefined && (!Number.isInteger(days) || days < 1 || days > 366)) {
      const kept = keptFrom(locale, 'hours.holiday.daysBad', b);
      if (kept) return sentBack(req, reply, 'settings', await hoursBody(s, locale, null, kept, null, 'holiday'));
    }
    const lastDay = (): string | null => {
      if (b['days'] === undefined) return closureDateField(b, 'to');
      if (!from || from === 'not-a-date') return from;
      const d = new Date(`${from}T00:00:00Z`);
      if (Number.isNaN(d.getTime())) return 'not-a-date';
      d.setUTCDate(d.getUTCDate() + days - 1);
      return d.toISOString().slice(0, 10);
    };
    const r = await addClosure(deps.db, s.businessId, { label: b['label'] ?? null, from, to: lastDay() });
    if (r.code === 'added') return flashTo(reply, '/app/settings/closures', 'closures.flash.added', { label: r.label });
    const kept = keptFrom(locale, `closures.flash.${r.code}`, b);
    if (kept) return sentBack(req, reply, 'settings', await hoursBody(s, locale, null, kept, null, 'holiday'));
    return flashTo(reply, '/app/settings/closures', `closures.flash.${r.code}` as MessageKey);
  });

  app.post('/app/settings/closures/:id/remove', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const r = await removeClosure(deps.db, s.businessId, id);
    return r.code === 'removed'
      ? flashTo(reply, '/app/settings/closures', 'closures.flash.removed', undefined, `/app/settings/closures/${id}/restore`)
      : flashTo(reply, '/app/settings/closures', `closures.flash.${r.code}` as MessageKey);
  });

  // Phase 5 — Undo, from the notice that followed removing a closure.
  app.post('/app/settings/closures/:id/restore', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const r = UUID.test(id) ? await restoreClosure(deps.db, s.businessId, id) : { code: 'failed' as const };
    return flashTo(reply, '/app/settings/closures', r.code === 'restored' ? 'closures.flash.restored' : 'closures.flash.failed');
  });

  // M46 — one order: what she recorded, the proforma, and the form that
  // records the next thing. Reached from the conversation it came out of.
  /**
   * THE WARMTH RUN (2026-10-03), phase 3 — a customer's profile card, as a
   * page. Every face in the product links here; the page's script lifts the
   * card into a sheet over the page it was opened from. Another business's
   * customer is not found, as a missing one is (row security).
   *
   * Phase 9 — waiting is read as THIS reader sees it (the Inbox's rule), and
   * the conversation the card was opened from (the page that asked for it,
   * this site's own conversation page) is told to the card: its door does
   * not lead back to it, and the page's back link does.
   */
  /**
   * Block P (0244) — THE SAME PERSON. Customers → Possible same person lists each open pair; the customer's page links,
   * unlinks, makes a record main and makes a link code. Owner and team; the accountant's guard turns them away, and
   * the database refuses them too. Every write is the database's function, naming who did it; nothing moves.
   */
  app.get('/app/customers/same-person', authed('customers', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    const pairs = bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => suggestedPairs(tx, 50)) : [];
    return { title: t(locale, 'samePerson.title'),
      bodyHtml: customerArea(renderSamePersonPage(pairs, locale, new Date(), flashBanner(takeFlash(req, reply))), locale, 'all') };
  }));
  const samePersonWrite = (
    write: (tx: Tx, req: FastifyRequest, by: string) => Promise<unknown>, done: MessageKey,
  ) => async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/customers');
    const back = samePersonBack((req.body as { back?: unknown } | undefined)?.back);
    try {
      await withTenantTx(deps.db, bid.value, (tx) => write(tx, req, personOf(s).id));
    } catch (e) {
      const code = (e as { code?: unknown }).code;
      return flashTo(reply, back, code === 'NP003' ? 'samePerson.flash.limit' : 'samePerson.flash.refused');
    }
    return flashTo(reply, back, done);
  };
  const pairOf = (req: FastifyRequest): readonly [string, string] => {
    const b = (req.body ?? {}) as { a?: unknown; b?: unknown };
    const a = typeof b.a === 'string' && UUID.test(b.a) ? b.a : null;
    const c = typeof b.b === 'string' && UUID.test(b.b) ? b.b : null;
    if (!a || !c) throw Object.assign(new Error('two customers'), { code: 'NP001' });
    return [a, c];
  };
  const clientOf = (req: FastifyRequest): string => {
    const id = (req.params as { clientId: string }).clientId;
    if (!UUID.test(id)) throw Object.assign(new Error('a customer'), { code: 'NP001' });
    return id;
  };
  app.post('/app/customers/same-person/link', samePersonWrite((tx, req, by) => { const [a, b] = pairOf(req); return linkPersons(tx, a, b, by); }, 'samePerson.flash.linked'));
  app.post('/app/customers/same-person/dismiss', samePersonWrite((tx, req, by) => { const [a, b] = pairOf(req); return dismissPair(tx, a, b, by); }, 'samePerson.flash.dismissed'));
  app.post('/app/customers/:clientId/person/unlink', samePersonWrite((tx, req, by) => unlinkPerson(tx, clientOf(req), by), 'samePerson.flash.unlinked'));
  app.post('/app/customers/:clientId/person/main', samePersonWrite((tx, req, by) => setPersonMain(tx, clientOf(req), by), 'samePerson.flash.main'));
  app.post('/app/customers/:clientId/person/code', samePersonWrite((tx, req, by) => makeLinkCode(tx, clientOf(req), by), 'samePerson.flash.code'));

  app.get('/app/customers/:clientId', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { clientId: string }).clientId;
    const query = customerQuery(req);
    // An explicit invalid selection is a refusal, never a fallback to a different conversation.
    const rawConversation = (req.query as Record<string,unknown>)['conversation'];
    const selection = bid.ok && (rawConversation === undefined || typeof rawConversation === 'string')
      ? await withTenantTx(deps.db, bid.value, (tx) => readCustomerSelection(tx, {businessId:bid.value,clientId:id,viewerId:personOf(s).id,
        ...query,...(query.conversation !== undefined ? {conversationId:query.conversation} : {})})) : null;
    if (!selection) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.customers'), active: 'customers',
      bodyHtml: missingPage(locale, t(locale, 'inbox.notFound'), { href: '/app/customers', label: t(locale, 'customers.back') }),
    }));
    const file = selection.conversationId ? await loadCustomerFile(deps.db,s.businessId,selection.conversationId,
      {realOnly:true,expectedClientId:selection.card.clientId}) : null;
    if (selection.conversationId && !file) return reply.callNotFound();
    // A label put on from this page comes back with `opened`: the conversation the page was first opened from (2026-11-29).
    const openedParam = (req.query as Record<string, unknown>)['opened'];
    const openedAsked = cardOpenedFrom(req.headers.referer, req.headers.host) ?? (typeof openedParam === 'string' && UUID.test(openedParam) ? openedParam.toLowerCase() : null);
    // Only a conversation of THIS customer, in this workspace, is a way back: another workspace's id (or another customer's)
    // is dropped, never drawn as a link or carried in a form (the authorization walk).
    const openedFrom = openedAsked && bid.ok ? await withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ id: string }>`
      select id::text as id from conversations where id = ${openedAsked}::uuid and business_id = ${bid.value}::uuid
         and client_id = ${selection.card.clientId}::uuid`.execute(tx)).rows[0]?.id ?? null) : null;
    // S2 (0196) — the customer's labels, and the workspace's to pick from: on their page (the owner, 2026-11-29).
    const labelled = bid.ok ? await withTenantTx(deps.db, bid.value, async (tx) => ({
      clientId: selection.card.clientId, labels: await labelsOf(tx, bid.value, selection.card.clientId),
      allLabels: (await listLabels(tx, bid.value)).map((l) => l.name) })) : null;
    // What the panel beside a conversation knew, for the conversation this page is open on (the owner, 2026-11-29).
    const now = new Date();
    const panel = bid.ok && selection.conversationId && file ? await withTenantTx(deps.db, bid.value, (tx) => loadCustomerPanel(tx, selection.conversationId!)) : null;
    const today = dayKey(now, workspaceZone());
    const factsHtml = panel && selection.conversationId ? customerFacts(panel, (await loadCalendar(deps.db, s.businessId, {
      from: today, to: addDays(today, 15), category: null, buyer: panel.clientId, outreach: outreachShown(),
    }, now)).entries.filter((e) => e.at >= now || e.allDay).slice(0, 4), locale, now, selection.conversationId) : '';
    // Block P (0244) — the person this customer belongs to: their records, what may be them, the link code, the history.
    const linkQ = (req.query as Record<string, unknown>)['link'];
    const person = bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => personView(tx, selection.card.clientId, typeof linkQ === 'string' ? linkQ : '')) : null;
    const personHtml = person ? renderPersonSection(person, selection.card.clientId, locale, now, `/app/customers/${selection.card.clientId}`) : '';
    // Jury fix G4 — their own details beside the timeline; the owner changes them on a page of its own.
    const about = bid.ok ? await withTenantTx(deps.db, bid.value, async (tx) => {
      const d = await readDetails(tx, bid.value, selection.card.clientId);
      return d ? { d, own: await readFieldValues(tx, bid.value, selection.card.clientId) } : null;
    }) : null;
    const aboutHtml = about ? renderAbout(locale, selection.card.clientId, about.d, mayDo(personOf(s), 'data_rights'), about.own) : '';
    return reply.type('text/html; charset=utf-8').header('cache-control', 'private, no-store').send(page(req, {
      title: selection.card.name ?? t(locale, 'common.buyer'), active: 'customers',
      bodyHtml: customerArea(renderCustomerRecord(selection,file,locale,now,personOf(s),
        {openedFrom,...(query.from === undefined ? {} : {returnHref:customerReturnHref(query.from)}),flash:takeFlash(req,reply),
          ...(labelled ? {labelsHtml:labelsBlock(labelled,locale,null,{...(openedFrom ? {opened:openedFrom} : {}),
            ...(selection.conversationId ? {conversation:selection.conversationId} : {}),...(query.from !== undefined ? {from:query.from} : {})})} : {}),
          ...(factsHtml ? {factsHtml} : {}),personHtml,aboutHtml}),locale,'all'),
    }));
  });

  app.get('/app/orders/:id', authed('customers', async (sess, req, locale, reply) => {
    const id = (req.params as { id: string }).id;
    const v = UUID.test(id) ? await loadOrder(deps.db, sess.businessId, id) : null;
    if (!v) { reply.code(404); return missingPage(locale, t(locale, 'order.notFound'), { href: '/app/customers/orders', label: t(locale, 'customers.ordersBack') }); }
    // Phase 9 of the warmth run (V1-184) — the tab names whose order it is, as the heading does.
    const from = customerQuery(req).from;
    return { bodyHtml: customerArea(renderOrder(v, locale, takeFlash(req, reply), { publicBaseUrl: deps.publicBaseUrl,
      ...(from === undefined ? {} : {returnHref:customerReturnHref(from)}) }),locale,'orders'), title: orderTitle(locale, v) };
  }));

  // Phase 9 (V1-188) — the proforma as a file, the same text the page shows:
  // "copy it into your own paperwork" had nothing to take it with.
  app.get('/app/orders/:id/proforma.txt', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const v = UUID.test(id) ? await loadOrder(deps.db, s.businessId, id) : null;
    const text = v ? proformaText(v) : null;
    if (!v || !text) return reply.callNotFound();
    return reply.type('text/plain; charset=utf-8')
      .header('content-disposition', `attachment; filename="${proformaFileName(v)}"`)
      .header('cache-control', 'no-store')
      .send(`${text}\n`);
  });

  /**
   * Phase 2c (0151) — the order's proforma link, made or turned off from the conversation or the order (`from`
   * says which page to return to). Making it needs what the proforma needs (`proformaText`), sends nothing, and is
   * idempotent; both are written on the conversation's trail, as the price link's are.
   */
  const proformaLinkAction = (verb: '' | '/off') =>
    app.post(`/app/orders/:id/proforma-link${verb}`, async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const id = (req.params as { id: string }).id;
      const from = ((req.body ?? {}) as Record<string, string | undefined>)['from'];
      const bid = parseBusinessId(s.businessId);
      const v = bid.ok && UUID.test(id) ? await loadOrder(deps.db, s.businessId, id) : null;
      const to = v && from === 'conversation' ? conversationUrl(v.conversationId) : `/app/orders/${encodeURIComponent(id)}`;
      if (!bid.ok || !v || (verb === '' && proformaText(v) === null)) return flashTo(reply, to, 'pi.owner.flash.failed');
      const done = await withTenantTx(deps.db, bid.value, async (tx) => {
        if (verb === '/off') {
          if (!(await stopProformaLink(tx, bid.value, v.orderId))) return false;
          await tenantRepos(tx, bid.value).events.append(v.conversationId as never, 'proforma_link_off', { orderId: v.orderId });
          return true;
        }
        const made = await makeProformaLink(tx, bid.value, v.orderId);
        if (!made) return false;
        if (made.made) await tenantRepos(tx, bid.value).events.append(v.conversationId as never, 'proforma_link_made', { orderId: v.orderId });
        return true;
      });
      return flashTo(reply, to, done ? (verb === '/off' ? 'pi.owner.flash.off' : 'pi.owner.flash.made') : 'pi.owner.flash.failed');
    });
  proformaLinkAction('');
  proformaLinkAction('/off');

  app.post('/app/orders/:id/update', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const r = await recordOrderUpdate(deps.db, s.businessId, id, {
      state: b['state'] ?? '', note: b['note'] ?? null, trackingReference: b['tracking'] ?? null,
      actor: personOf(s).id, now: new Date(),
    });
    return flashTo(reply, customerActionHref(req, `/app/orders/${encodeURIComponent(id)}`), `order.flash.${r.code === 'recorded' ? 'recorded' : r.code}` as MessageKey);
  });

  // Jury fix G3 (0259) — an order's payment mark, its address, and its lines: anyone who works on orders, as the
  // stage is. Each answers on the order's page.
  const orderAction = (path: string, act: (tx: Tx, bid: BusinessId, id: string, b: Record<string, string | undefined>,
    s: NonNullable<ReturnType<typeof sessionOf>>, params: Record<string, string>) => Promise<MessageKey>) =>
    app.post(`/app/orders/:id${path}`, async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const params = req.params as Record<string, string>;
      const id = params['id'] ?? '';
      const bid = parseBusinessId(s.businessId);
      const to = customerActionHref(req, `/app/orders/${encodeURIComponent(id)}`);
      if (!bid.ok || !UUID.test(id)) return flashTo(reply, to, 'order.flash.failed');
      const b = (req.body ?? {}) as Record<string, string | undefined>;
      const key = await withTenantTx(deps.db, bid.value, (tx) => act(tx, bid.value, id, b, s, params));
      return flashTo(reply, to, key);
    });
  orderAction('/payment', async (tx, bid, id, b) => {
    const st = b['state'];
    return isPaymentState(st) && await setPaymentState(tx, bid, id, st, new Date()) ? 'juryG.order.flash.payment' : 'order.flash.failed';
  });
  orderAction('/address', async (tx, bid, id, b) => {
    const a = (b['address'] ?? '').trim().slice(0, 500) || null;
    return await setShippingAddress(tx, bid, id, a) ? 'juryG.order.flash.address' : 'order.flash.failed';
  });
  orderAction('/lines', async (tx, bid, id, b, s) => {
    const productId = (b['product'] ?? '').trim();
    const description = (b['description'] ?? '').trim().slice(0, 200) || null;
    const option = (b['option'] ?? '').trim().slice(0, 200) || null;
    const qty = Number((b['quantity'] ?? '').trim());
    const rawPrice = (b['price'] ?? '').trim();
    const read = rawPrice === '' ? null : readTypedAmount(rawPrice);
    const price = read === null || read === 'ambiguous' || signOf(read) < 0 ? null : roundDecimal(read, 4);
    if ((!UUID.test(productId) && !description) || !Number.isInteger(qty) || qty < 1 || qty > 1_000_000
      || (rawPrice !== '' && price === null)) return 'juryG.order.flash.lineRefused';
    const n = await addOrderLine(tx, bid, id, { productId: UUID.test(productId) ? productId : null, description, option,
      quantity: qty, unitPrice: price === null ? null : String(price), actor: personOf(s).id });
    return n === null ? 'juryG.order.flash.lineRefused' : 'juryG.order.flash.lineAdded';
  });
  orderAction('/lines/:n/remove', async (tx, bid, id, _b, s, params) =>
    await removeOrderLine(tx, bid, id, Number(params['n']), personOf(s).id) ? 'juryG.order.flash.lineRemoved' : 'order.flash.failed');

  const teamBid = (raw: string): BusinessId | null => { const b = parseBusinessId(raw); return b.ok ? b.value : null; };
  // M47 — who works here. OWNER ONLY: handing someone a way in is hers — and
  // since G9a the page too, not only the form's POST.
  app.get('/app/settings/team', ownerPage('people', 'settings', '/app/settings/setup', async (sess, req, reply, locale) => {
    // A code is shown ONCE: read from the cookie the POST set, and cleared in
    // the same response. Never in a URL, never stored.
    const cookie = parseCookies(req.headers.cookie)[ISSUED_COOKIE];
    const justIssued = readIssuedCode(deps.sessionSecret, cookie, Date.now());
    if (cookie !== undefined) writeCookie(reply, ISSUED_COOKIE, '', { path: ISSUED_PATH, maxAgeSec: 0 });
    return renderPeople({
      people: await loadPeople(deps.db, sess.businessId), justIssued,
      business: businessName(),
      // S3 (0198) — hand-offs in turn.
      ...(teamBid(sess.businessId) ? { rotation: await withTenantTx(deps.db, teamBid(sess.businessId)!, (tx) => rotationOf(tx, teamBid(sess.businessId)!)) } : {}),
    }, locale,
      takeFlash(req, reply));
  }));

  // Jury fix S4 (2026-12-04) — Team's two sub-pages: inviting someone, and the whole table of what each role can do.
  app.get(TEAM_INVITE_PAGE, ownerPage('people', 'settings', '/app/settings/setup', async (sess, req, reply, locale) =>
    // J2 — the people too: anyone who still signs in with a code can be sent a link from here.
    renderPeople({ people: await loadPeople(deps.db, sess.businessId), justIssued: null, business: businessName() }, locale, takeFlash(req, reply), new Date(), 'invite')));
  app.get(TEAM_ROLES_PAGE, ownerPage('people', 'settings', '/app/settings/setup', async (_sess, req, reply, locale) =>
    renderPeople({ people: [], justIssued: null, business: businessName() }, locale, takeFlash(req, reply), new Date(), 'roles')));

  /**
   * Block G (0255) — Settings → Team groups: the team's own Telegram groups, the owner's (`people`, as Team is). A code
   * made here is drawn on the page this POST answers with: never in an address, kept only as its hash.
   */
  const isUuid = (x: string): boolean => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
  const teamGroupsPage = async (s: OwnerSession, req: FastifyRequest, reply: FastifyReply, locale: Locale,
    code: { purpose: 'group' | 'member'; code: string; who?: string } | null) => {
    const bid = teamBid(s.businessId)!;
    const v = await withTenantTx(deps.db, bid, async (tx) => ({ groups: await groupsView(tx, bid), people: await teamPeople(tx, bid) }));
    const body = renderTeamGroups({ bot: deps.teamGroupsBot ?? null, ...v, code, now: new Date() }, locale, takeFlash(req, reply));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'tgPage.title'), active: 'people', bodyHtml: body }));
  };
  app.get(TEAM_GROUPS_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/setup');
    if (!s || !teamBid(s.businessId)) return reply;
    return teamGroupsPage(s, req, reply, localeOf(req), null);
  });
  app.post(`${TEAM_GROUPS_PAGE}/code`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid || !deps.teamGroupsBot) return reply.redirect(TEAM_GROUPS_PAGE);
    const code = await withTenantTx(deps.db, bid, (tx) => makeCode(tx, bid, 'group', null, personOf(s).id));
    return teamGroupsPage(s, req, reply, localeOf(req), { purpose: 'group', code });
  });
  app.post(`${TEAM_GROUPS_PAGE}/member-code`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid || !deps.teamGroupsBot) return reply.redirect(TEAM_GROUPS_PAGE);
    const person = String((req.body as { person?: unknown } | undefined)?.person ?? '');
    const made = await withTenantTx(deps.db, bid, async (tx) => {
      const who = (await teamPeople(tx, bid)).find((p) => p.id === person && !p.accountant);
      return who ? { code: await makeCode(tx, bid, 'member', who.id, personOf(s).id), who: who.name } : null;
    });
    if (!made) return flashTo(reply, TEAM_GROUPS_PAGE, 'tgPage.flash.notSaved');
    return teamGroupsPage(s, req, reply, localeOf(req), { purpose: 'member', code: made.code, who: made.who });
  });
  app.post(`${TEAM_GROUPS_PAGE}/:id/access`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_GROUPS_PAGE);
    const access = (req.body as { access?: unknown } | undefined)?.access;
    const id = (req.params as { id: string }).id;
    const done = (access === 'public' || access === 'team') && isUuid(id)
      && await withTenantTx(deps.db, bid, (tx) => setGroup(tx, bid, id, { access }, personOf(s).id));
    return flashTo(reply, `${TEAM_GROUPS_PAGE}#group-${id}`, done ? 'tgPage.flash.saved' : 'tgPage.flash.notSaved');
  });
  app.post(`${TEAM_GROUPS_PAGE}/:id/money`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_GROUPS_PAGE);
    const id = (req.params as { id: string }).id;
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    const done = isUuid(id) && await withTenantTx(deps.db, bid, (tx) => setGroup(tx, bid, id, { money: on }, personOf(s).id));
    return flashTo(reply, `${TEAM_GROUPS_PAGE}#group-${id}`, done ? 'tgPage.flash.saved' : 'tgPage.flash.notSaved');
  });
  app.post(`${TEAM_GROUPS_PAGE}/:id/unlink`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_GROUPS_PAGE);
    const id = (req.params as { id: string }).id;
    const done = isUuid(id) && await withTenantTx(deps.db, bid, (tx) => unlinkGroup(tx, bid, id, personOf(s).id));
    return flashTo(reply, TEAM_GROUPS_PAGE, done ? 'tgPage.flash.unlinked' : 'tgPage.flash.notSaved');
  });
  app.post(`${TEAM_GROUPS_PAGE}/members/:id/match`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_GROUPS_PAGE);
    const id = (req.params as { id: string }).id;
    const person = String((req.body as { person?: unknown } | undefined)?.person ?? '');
    const done = isUuid(id) && (person === '' || isUuid(person)) && await withTenantTx(deps.db, bid, async (tx) => {
      // An accountant is never a group's team member: matched, they would see what only the team sees.
      if (person !== '' && !(await teamPeople(tx, bid)).some((p) => p.id === person && !p.accountant)) return false;
      return matchMember(tx, bid, id, person === '' ? null : person, personOf(s).id);
    });
    return flashTo(reply, TEAM_GROUPS_PAGE, done ? 'tgPage.flash.saved' : 'tgPage.flash.notSaved');
  });
  app.post(`${TEAM_GROUPS_PAGE}/members/:id/trusted`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_GROUPS_PAGE);
    const id = (req.params as { id: string }).id;
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    const done = isUuid(id) && await withTenantTx(deps.db, bid, (tx) => setTrusted(tx, bid, id, on, personOf(s).id));
    return flashTo(reply, TEAM_GROUPS_PAGE, done ? 'tgPage.flash.saved' : 'tgPage.flash.notSaved');
  });

  /** S3 (0198) — hand-offs in turn, on or off, and one person's place in it: the owner's (`people`). */
  app.post('/app/settings/people/turn', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people#turn');
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect('/app/settings/people');
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    await withTenantTx(deps.db, bid, (tx) => setRotationOn(tx, bid, on));
    return flashTo(reply, '/app/settings/people#turn', on ? 'turn.flash.on' : 'turn.flash.off');
  });
  app.post('/app/settings/people/:id/turn', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people#turn');
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect('/app/settings/people');
    const f = (req.body ?? {}) as { inTurn?: unknown; awayUntil?: unknown };
    const day = typeof f.awayUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f.awayUntil) ? f.awayUntil : '';
    // Away until the END of that day, in the workspace's own day; an empty box is "here".
    const awayUntil = day ? dayStart(addDays(day, 1), workspaceZone()) : null;
    const done = await withTenantTx(deps.db, bid, (tx) => setPersonTurn(tx, bid, (req.params as { id: string }).id, { inRotation: f.inTurn === '1', awayUntil }));
    return flashTo(reply, '/app/settings/people#turn', done ? 'turn.flash.saved' : 'turn.flash.notSaved');
  });

  /**
   * Rule 104 — "In turn" is a switch in a person's row: it acts at once, and leaves the day they are away until as
   * it is (the older route above sets both, for a form that carries both).
   */
  /** J7 (rule 138) — the owner makes a member of the team a team lead, or a lead a member of the team again. */
  app.post('/app/settings/people/:id/role', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', `${TEAM_PAGE}#people`);
    if (!s) return reply;
    const id = (req.params as { id: string }).id;
    const role = (req.body as { role?: unknown } | undefined)?.role;
    if (role !== 'team' && role !== 'lead') return flashTo(reply, `${TEAM_PAGE}#people`, 'people.flash.failed');
    const r = await setPersonRole(deps.db, s.businessId, id, role);
    return flashTo(reply, `${TEAM_PAGE}#people`, r === 'failed' ? 'people.flash.failed' : r === 'same' ? 'j7.flash.same' : 'j7.flash.changed');
  });
  app.post('/app/settings/people/:id/in-turn', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people#turn');
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect('/app/settings/people');
    const id = (req.params as { id: string }).id;
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    const done = await withTenantTx(deps.db, bid, async (tx) => {
      const person = (await rotationOf(tx, bid)).people.find((p) => p.id === id);
      return person ? setPersonTurn(tx, bid, id, { inRotation: on, awayUntil: person.awayUntil }) : false;
    });
    return flashTo(reply, `${TEAM_PAGE}#people`, done ? 'turn.flash.saved' : 'turn.flash.notSaved');
  });
  /**
   * Rule 104 — Team's ONE Save: every person's "Away until" (a date is a field), and a name asked of someone called
   * by the business's name. The names are checked first; then only what was changed is saved, each with the save it
   * always had (`setPersonTurn`, which keeps the person in turn or not as they are; `renamePerson`).
   */
  app.post(TEAM_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_PAGE);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const now = new Date();
    const names = Object.entries(b).flatMap(([k, v]) => /^name_[0-9a-f-]{36}$/i.test(k) && typeof v === 'string' && v.trim() !== '' ? [{ id: k.slice(5), name: v }] : []);
    for (const n of names) {
      const v = validatePerson(n.name);
      if (!v.ok) return flashTo(reply, TEAM_PAGE, `people.flash.${v.error}` as MessageKey);
    }
    let failed = false;
    await withTenantTx(deps.db, bid, async (tx) => {
      for (const p of (await rotationOf(tx, bid)).people) {
        const sent = b[`away_${p.id}`];
        if (p.accountant || typeof sent !== 'string') continue;
        const day = /^\d{4}-\d{2}-\d{2}$/.test(sent) ? sent : '';
        if (day === awayDay(p.awayUntil, now)) continue;
        // Away until the END of that day, in the workspace's own day; an empty box is "here".
        if (!await setPersonTurn(tx, bid, p.id, { inRotation: p.inRotation, awayUntil: day ? dayStart(addDays(day, 1), workspaceZone()) : null })) failed = true;
      }
    });
    for (const n of names) if ((await renamePerson(deps.db, s.businessId, n.id, n.name)).code !== 'renamed') failed = true;
    return flashTo(reply, TEAM_PAGE, failed ? 'turn.flash.notSaved' : 'ws.flash.saved');
  });

  /**
   * Jury fix J2 (0257; SELLER-21, SELLER-M6, SELLER-36, BOOKS-35) — a teammate is invited by a link, not handed a code.
   * The login and its one-time link to choose a password are made by `invite_login`; the link is e-mailed where this
   * installation sends mail, and shown once on Team (a five-minute cookie, never a URL) to share on WhatsApp or copy.
   * The access code `addPerson` still makes is never shown: the person's way in is their own e-mail and password.
   */
  const inviteLinkOf = (req: FastifyRequest, token: string, locale: Locale): string =>
    `${(deps.publicBaseUrl ?? `${req.protocol}://${req.hostname}`).replace(/\/+$/, '')}/login/set-password?t=${token}&l=${locale}`;
  const issueInvite = async (
    req: FastifyRequest, reply: FastifyReply, s: OwnerSession, person: { id: string; name: string }, email: string,
  ): Promise<InviteOutcome> => {
    const locale = localeOf(req);
    const token = randomBytes(32).toString('base64url');
    const outcome = await inviteLogin(deps.db, {
      businessId: s.businessId, personId: person.id, email,
      passwordHash: await hashPassword(randomBytes(32).toString('base64url')),
      tokenHash: setupTokenHash(token), minutes: INVITE_DAYS * 24 * 60, madeBy: `invite:${personOf(s).id}`,
    }).catch((): InviteOutcome => 'bad');
    if (outcome !== 'made' && outcome !== 'again') return outcome;
    const link = inviteLinkOf(req, token, locale);
    let mailedTo: string | null = null;
    if (codeMail) {
      const sent = await codeMail.send({
        to: email, subject: mailT(locale, 'invite.mail.subject', { business: businessName() ?? 'Nomi' }),
        // As the reset mail: the address isolated, the link bare on its own line.
        text: mailT(locale, 'invite.mail.body', { name: person.name, business: businessName() ?? 'Nomi', link, days: INVITE_DAYS }),
      }).catch(() => ({ ok: false as const, error: 'unreachable' }));
      if (sent.ok) mailedTo = email;
      else req.log.warn({ reason: sent.error }, 'invitation mail could not be sent');
    }
    writeCookie(reply, ISSUED_COOKIE, mintIssuedCode(deps.sessionSecret, { name: person.name, link, mailedTo }, Date.now()),
      { path: ISSUED_PATH, maxAgeSec: Math.floor(ISSUED_TTL_MS / 1000) });
    return outcome;
  };

  app.post('/app/settings/people', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const body = (req.body as { name?: string; email?: string; accountant?: string } | undefined) ?? {};
    const name = String(body.name ?? '');
    const email = normalizeEmail(String(body.email ?? ''));
    // A6 — an accountant only where the books are on (the box is not drawn elsewhere; a forged one is refused).
    if (body.accountant === 'on' && !booksShown()) return flashTo(reply, TEAM_INVITE_PAGE, 'people.flash.failed');
    if (!isEmailShape(email) || email.length > 254) return flashTo(reply, TEAM_INVITE_PAGE, 'invite.flash.email');
    // Checked before anyone is added, so a refused address leaves nobody behind.
    if (await lookupLogin(deps.db, email).catch(() => null)) return flashTo(reply, TEAM_INVITE_PAGE, 'invite.flash.taken');
    const r = await addPerson(deps.db, s.businessId, deps.sessionSecret, name, body.accountant === 'on' ? 'accountant' : 'team');
    if (r.code !== 'added') {
      return flashTo(reply, TEAM_INVITE_PAGE, `people.flash.${r.code}` as MessageKey);
    }
    const outcome = await issueInvite(req, reply, s, { id: r.id, name: r.name }, email);
    if (outcome !== 'made') {
      // The address was taken between the check and the write, or the write failed: the person goes again.
      await removePerson(deps.db, s.businessId, r.id).catch(() => undefined);
      return flashTo(reply, TEAM_INVITE_PAGE, outcome === 'taken' ? 'invite.flash.taken' : 'people.flash.failed');
    }
    return flashTo(reply, '/app/settings/people', 'invite.flash.invited', { name: r.name });
  });

  /** J2 — someone already on the team who still signs in with a code gets a link to an e-mail sign-in of their own. */
  app.post(TEAM_LINK_ACTION, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const body = (req.body as { person?: string; email?: string } | undefined) ?? {};
    const email = normalizeEmail(String(body.email ?? ''));
    const id = String(body.person ?? '');
    if (!isEmailShape(email) || email.length > 254) return flashTo(reply, TEAM_INVITE_PAGE, 'invite.flash.email');
    const person = (await loadPeople(deps.db, s.businessId)).find((p) => p.id === id && !p.isOwner);
    if (!person) return flashTo(reply, TEAM_INVITE_PAGE, 'people.flash.failed');
    const outcome = await issueInvite(req, reply, s, person, email);
    if (outcome === 'made' || outcome === 'again') return flashTo(reply, '/app/settings/people', 'invite.flash.invited', { name: person.name });
    const key: MessageKey = outcome === 'taken' ? 'invite.flash.taken' : outcome === 'signed_in' ? 'invite.flash.signedIn'
      : outcome === 'other_email' ? 'invite.flash.otherEmail' : 'people.flash.failed';
    return flashTo(reply, TEAM_INVITE_PAGE, key);
  });

  // A5 — who answers buyers. Owner-only by the same rule as people: it is the team.
  const teamFlash = (reply: FastifyReply, key: MessageKey, params?: Record<string, string | number>) =>
    flashTo(reply, '/app/assistant/name#assistants', key, params);

  app.post('/app/settings/people/assistants', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const r = await addAssistantFromForm(deps.db, s.businessId, (req.body ?? {}) as Record<string, unknown>, personOf(s).id);
    facts.evict(s.businessId);
    return teamFlash(reply, assistantFlash(r.outcome, 'added'), { who: r.name });
  });

  app.post('/app/settings/people/assistants/:id', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const body = (req.body ?? {}) as Record<string, unknown>;
    // Jury fix D15 (SELLER-28) — Save on the main assistant while its name waits IS the confirmation (rule 2): the
    // same write the old "Confirm the name" made (nameAssistant), before the rest of the form is saved.
    let confirmed = false;
    if (body['confirm_name'] === '1') {
      const main = (await loadAssistants(deps.db, s.businessId)).find((a) => a.isDefault);
      if (main && main.id === (req.params as { id: string }).id) {
        const r = await nameAssistant(deps.db, s.businessId, String(body['name'] ?? ''), personOf(s).id);
        if (!r.ok) return teamFlash(reply, `pilot.assistant.problem.${r.problem}` as MessageKey);
        facts.evict(s.businessId);
        confirmed = true;
      }
    }
    // 0230 — before it goes live: every saved case runs against the new voice first, when there are any.
    if (/^[0-9a-f-]{36}$/i.test((req.params as { id: string }).id)) {
      const staged = await checkFirst(s, { kind: 'voice', assistantId: (req.params as { id: string }).id, input: { name: String(body['name'] ?? ''), role: String(body['role'] ?? ''), note: String(body['note'] ?? ''),
        channels: channelsFromForm(body), tone: String(body['tone'] ?? ''), length: String(body['length'] ?? ''), emoji: String(body['emoji'] ?? '') } }, String(body['name'] ?? '').trim().slice(0, 200), []);
      if (staged) return flashTo(reply, `${CHECKS}/${staged}`, 'cases.flash.started', { n: 0 });
    }
    const outcome = await updateAssistantFromForm(deps.db, s.businessId, (req.params as { id: string }).id,
      body, personOf(s).id);
    facts.evict(s.businessId);
    return teamFlash(reply, confirmed && outcome === 'saved' ? 'as.d15.flash.confirmed' : assistantFlash(outcome, 'saved'));
  });

  app.post('/app/settings/people/assistants/:id/archive', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const outcome = await archiveAssistantById(deps.db, s.businessId, (req.params as { id: string }).id, personOf(s).id);
    return teamFlash(reply, assistantFlash(outcome, 'archived'));
  });

  // The design pass (UI-PASS 5) — a person called by the business's name is
  // asked for their own; the owner's act, like adding and removing people.
  app.post('/app/settings/people/:id/name', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const r = await renamePerson(deps.db, s.businessId, (req.params as { id: string }).id,
      String((req.body as { name?: string } | undefined)?.name ?? ''));
    return r.code === 'renamed'
      ? flashTo(reply, '/app/settings/people', 'people.flash.renamed', { name: r.name })
      : flashTo(reply, '/app/settings/people', `people.flash.${r.code}` as MessageKey);
  });

  app.post('/app/settings/people/:id/remove', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const locale = localeOf(req);
    const r = await removePerson(deps.db, s.businessId, (req.params as { id: string }).id);
    // S1 — signed out NOW, not within the minute the answer is remembered for.
    liveness.evict(livenessKey(s.businessId, (req.params as { id: string }).id));
    return flashTo(reply, '/app/settings/people', r.code === 'removed' ? 'people.flash.removed' : 'people.flash.failed');
  });

  /**
   * M40.1 — the domain her mail leaves as.
   *
   * OWNER ONLY, on the same list as turning writing-first on: a wrong record
   * here damages the address she has used with buyers for years, and the damage
   * is silent. Setting it CLEARS any previous check — see `setSendingDomain`.
   */
  app.post('/app/channels/domain', async (req, reply) => {
    const sess = await ownerOnly(req, reply, 'outreach', channelScreenHref('email'));
    if (!sess) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const bid = parseBusinessId(sess.businessId);
    const domain = String(b['domain'] ?? '').trim().toLowerCase();
    const selector = String(b['selector'] ?? '').trim().toLowerCase() || 'nomi';
    const shaped = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain)
      && /^[a-z0-9][a-z0-9-]*$/.test(selector);
    if (!bid.ok || !shaped) {
      return flashTo(reply, channelScreenHref('email'), bid.ok ? 'domain.flash.invalid' : 'domain.flash.failed');
    }
    await withTenantTx(deps.db, bid.value, (tx) =>
      setSendingDomain(tx, bid.value, { domain, dkimSelector: selector, by: personOf(sess).name }));
    return flashTo(reply, channelScreenHref('email'), 'domain.flash.saved');
  });

  app.post('/app/channels/domain/check', async (req, reply) => {
    const sess = await ownerOnly(req, reply, 'outreach', channelScreenHref('email'));
    if (!sess) return reply;
    const locale = localeOf(req);
    const bid = parseBusinessId(sess.businessId);
    if (!bid.ok) {
      return flashTo(reply, channelScreenHref('email'), 'domain.flash.failed');
    }
    // The lookup is I/O and can fail; a failure returns empty lists, which read
    // as 'missing'. It is never allowed to read as "fine". The mechanism to
    // require is the host's, else the connected mailbox's own (C6); with neither
    // the check says it cannot confirm (`no_sender`). The same function the
    // sweep's clock uses, so her button and the clock cannot disagree.
    const check = await checkSendingDomainNow({
      db: deps.db, resolveDns: deps.resolveDns, sendingInclude: deps.sendingInclude ?? null,
    }, bid.value, new Date());
    if (!check) {
      return flashTo(reply, channelScreenHref('email'), 'domain.flash.failed');
    }
    return flashTo(reply, channelScreenHref('email'), 'domain.flash.checked');
  });

  /**
   * M42 — letting her write to someone who never wrote first.
   *
   * OWNER ONLY, alongside `messaging_activation`. On WhatsApp this decision
   * risks the number permanently, and that is not a thing a staff code should
   * be able to do on her behalf.
   */
  app.post('/app/channels/outreach', async (req, reply) => {
    const sess = await ownerOnly(req, reply, 'outreach', CHANNELS_HOME);
    if (!sess) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const channel = OUTREACH_CHANNELS.find((c) => c === b['channel']);
    const bid = parseBusinessId(sess.businessId);
    if (!channel || !bid.ok) {
      return flashTo(reply, CHANNELS_HOME, 'outreach.flash.failed');
    }
    const enabled = b['enabled'] === 'true';
    const done = await withTenantTx(deps.db, bid.value, (tx) =>
      setOutreach(tx, bid.value, { channel, enabled, by: personOf(sess).name }));
    return flashTo(reply, channelScreenHref(screenOfChannel(channel)), !done ? 'outreach.flash.failed' : enabled ? 'outreach.flash.on' : 'outreach.flash.off');
  });

  /**
   * C4.a — the most first messages a day, on this channel. Owner-only for the
   * switch's own reason: the volume of mail that leaves in her name is her
   * decision about her name. Empty clears it back to the default, which the
   * form states as a number. Recorded as a new row carrying the switch as it
   * stands, so changing the number never changes whether writing first is on.
   */
  app.post('/app/channels/outreach/cap', async (req, reply) => {
    const sess = await ownerOnly(req, reply, 'outreach', CHANNELS_HOME);
    if (!sess) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const channel = OUTREACH_CHANNELS.find((c) => c === b['channel']);
    const bid = parseBusinessId(sess.businessId);
    const raw = typeof b['cap'] === 'string' ? b['cap'].trim() : '';
    const cap = raw === '' ? null : /^\d{1,5}$/.test(raw) && Number(raw) >= 1 ? Number(raw) : undefined;
    const failed = () => flashTo(reply, channel ? channelScreenHref(screenOfChannel(channel)) : CHANNELS_HOME, 'outreach.flash.failed');
    if (!channel || !bid.ok || cap === undefined) return failed();
    const done = await withTenantTx(deps.db, bid.value, async (tx) => {
      const current = (await outreachSettings(tx, bid.value)).get(channel);
      return setOutreach(tx, bid.value, {
        channel, enabled: current?.enabled === true, by: personOf(sess).name, dailyCap: cap,
      });
    });
    if (!done) return failed();
    return flashTo(reply, channelScreenHref(screenOfChannel(channel)), 'outreach.flash.cap', { n: String(cap ?? DAILY_OUTREACH_CEILING) });
  });

  /**
   * M38 — who she may write to. The list, and the two decisions about it.
   *
   * NOT owner-only: an attestation carries the name of whoever made it, and the
   * person who took the card is the person who knows. Suppressing is open in
   * the safe direction — more hands able to stop a send is never the risk.
   */
  /**
   * C6 · M50 — CONNECT HER MAILBOX, with a few clicks.
   *
   * OWNER ONLY, on the `outreach` action: this is the address mail leaves as,
   * in her name, to people who never wrote to her.
   *
   * THE CALLBACK IS TIED TO THE PERSON WHO STARTED IT. The start route puts a
   * signed, ten-minute cookie on this browser holding the PKCE verifier, a nonce
   * and her person id, scoped to `/app/connect`; the provider echoes the nonce in
   * `state`. A callback with no cookie, a stale one, another provider's, another
   * person's, or a mismatched nonce connects nothing — the shape of a login-CSRF
   * that would otherwise attach an attacker's mailbox to her factory.
   */
  const OAUTH_COOKIE = 'yf_oauth';
  const redirectUriFor = (provider: string) =>
    `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/${provider}/callback`;
  const channelsFlash = (reply: FastifyReply, key: string, vars?: Record<string, string>, to: string = CHANNELS_HOME) =>
    flashTo(reply, to, key as MessageKey, vars);

  app.get('/app/connect/:provider/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'outreach', channelScreenHref('email')); if (!s) return reply;
    // 4.1 fix D3 — a mailbox is a channel customers write to (`first_channel_at` counts it): the one connection
    // question every other connect asks (the operator's stop, the first connection's approval, the card), before
    // anything is asked of the provider.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    const locale = localeOf(req);
    const provider = OAUTH_PROVIDERS.find((p) => p === (req.params as { provider: string }).provider);
    const client = provider ? deps.oauthClients?.[provider] : undefined;
    if (!provider || !client || !deps.publicBaseUrl || !deps.credentialKey) {
      return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('email'));
    }
    const { verifier, challenge } = pkcePair();
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, OAUTH_COOKIE, mintOAuthState(deps.sessionSecret, { provider, verifier, nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/connect', maxAgeSec: 600 });
    // E1 — reading is asked for only when she ticked the box.
    const read = (req.query as { read?: string }).read === '1';
    return reply.redirect(authorizeUrl(provider, client, { redirectUri: redirectUriFor(provider), state: nonce, challenge, read }));
  });

  app.get('/app/connect/:provider/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'outreach', channelScreenHref('email')); if (!s) return reply;
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[OAUTH_COOKIE];
    // Used once, whatever happens next.
    writeCookie(reply, OAUTH_COOKIE, '', { path: '/app/connect', maxAgeSec: 0 });
    // 4.1 fix D3 — asked again on the way back, before the code is spent at the provider.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return flashTo(reply, CHANNELS_HOME, refused);
    const provider = OAUTH_PROVIDERS.find((p) => p === (req.params as { provider: string }).provider);
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    if (!provider || !state || state.provider !== provider || state.personId !== personOf(s).id
        || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('email'));
    }
    if (q.error || typeof q.code !== 'string' || !q.code) {
      return channelsFlash(reply, 'connect.flash.denied', undefined, channelScreenHref('email'));
    }
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('email'));
    const r = await completeMailConnection({
      db: deps.db, credentialKey: deps.credentialKey ?? null, clients: deps.oauthClients ?? {},
      fetchImpl: deps.oauthFetch ?? (fetch as unknown as OAuthFetch), now: () => new Date(),
    }, {
      businessId: bid.value, provider, code: q.code.slice(0, 2048), verifier: state.verifier,
      redirectUri: redirectUriFor(provider), by: personOf(s).name,
    });
    facts.evict(s.businessId);   // Phase 4b — a mailbox is a place buyers write: a setup step
    return r.outcome === 'connected'
      ? channelsFlash(reply, 'connect.flash.connected', { address: r.address ?? '' }, channelScreenHref('email'))
      : channelsFlash(reply, `connect.flash.${r.outcome}`, undefined, channelScreenHref('email'));
  });

  app.post('/app/connect/mail/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'outreach', channelScreenHref('email')); if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    const done = bid.ok && await disconnectMailbox(deps.db, { businessId: bid.value, by: personOf(s).name });
    facts.evict(s.businessId);
    return channelsFlash(reply, done ? 'connect.flash.disconnected' : 'connect.flash.rejected', undefined, channelScreenHref('email'));
  });

  /**
   * C10 — a business connects its OWN Page and Instagram through Meta's login.
   * Owner-only under the same decision as activating messaging: it decides
   * whose conversations land in this inbox, and as whom the replies leave.
   * The state cookie ties the callback to the person who pressed Connect;
   * when she manages several Pages, the user token she granted rides in that
   * state — encrypted — for the one round trip her choice takes.
   */
  registerInstagramCommentRoutes(app,{
    db:deps.db,meta:deps.metaConnect??null,configId:deps.metaCommentsConfigId??null,baseUrl:deps.publicBaseUrl??null,
    session:sessionOf,owner:(req,reply)=>ownerOnly(req,reply,'messaging_activation','/app/channels/instagram/comments'),
    sessionToken:req=>parseCookies(req.headers.cookie)[COOKIE]??'',locale:localeOf,page,flash:takeFlash,redirect:flashTo,connectionRefusal,
    ...(deps.queueOutboundDrive?{queueDrive:deps.queueOutboundDrive}:{}),...(deps.kickDrive?{kickDrive:deps.kickDrive}:{}),
  });
  const META_COOKIE = 'yf_meta';
  const metaRedirectUri = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/meta/callback`;
  const metaReady = () => (deps.metaLogin && deps.publicBaseUrl && deps.credentialKey && deps.metaConnect) ? deps.metaConnect : null;
  const metaFlash = (reply: FastifyReply, r: MetaConnectOutcome): FastifyReply => {
    switch (r.outcome) {
      case 'connected': return channelsFlash(reply, r.instagram ? 'connect.meta.flash.connected' : 'connect.meta.flash.connectedNoIg', { page: r.page }, channelScreenHref('meta'));
      case 'no_pages': case 'page_taken': case 'subscribe_failed': case 'unavailable':
        return channelsFlash(reply, `connect.meta.flash.${r.outcome}`, undefined, channelScreenHref('meta'));
      case 'not_configured': return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('meta'));
      default: return channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('meta'));
    }
  };

  app.get('/app/connect/meta/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('meta')); if (!s) return reply;
    // G7 — the operator stopped new connections, or (KS6) the first one waits for approval: nothing is asked of Meta.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const locale = localeOf(req);
    const mc = metaReady();
    if (!mc || !deps.metaLogin) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('meta'));
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, META_COOKIE,
      mintMetaState(deps.sessionSecret, { nonce, personId: personOf(s).id, tokenCiphertext: null }, Date.now()),
      { path: '/app/connect', maxAgeSec: 600 });
    return reply.redirect(metaDialogUrl(deps.metaLogin, { redirectUri: metaRedirectUri(), state: nonce, graphVersion: mc.graphVersion }));
  });

  app.get('/app/connect/meta/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('meta')); if (!s) return reply;
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[META_COOKIE];
    // Used once, whatever happens next.
    writeCookie(reply, META_COOKIE, '', { path: '/app/connect', maxAgeSec: 0 });
    // G7 — stopped while she was on Meta's page (or, KS6, not approved): nothing is connected.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const state = readMetaState(deps.sessionSecret, cookie, Date.now());
    if (!state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameMetaNonce(q.state, state.nonce)) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('meta'));
    }
    if (q.error || typeof q.code !== 'string' || !q.code) return channelsFlash(reply, 'connect.flash.denied', undefined, channelScreenHref('meta'));
    const mc = metaReady();
    const bid = parseBusinessId(s.businessId);
    if (!mc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('meta'));
    const r = await completeMetaConnection(mc, {
      businessId: bid.value, by: personOf(s).name, redirectUri: metaRedirectUri(), code: q.code.slice(0, 2048),
    });
    if (r.outcome === 'choose') {
      const carried = mintMetaState(deps.sessionSecret,
        { nonce: state.nonce, personId: personOf(s).id, tokenCiphertext: r.tokenCiphertext }, Date.now());
      // R4 (item 9) — the one callback that draws a page (the Pages to choose from): its address still holds Meta's
      // code (spent above, single-use), so it never leaves in a Referer.
      return reply.type('text/html; charset=utf-8').header('referrer-policy', 'no-referrer').send(page(req, {
        title: t(locale, 'connect.meta.choose.title'), active: 'channels',
        bodyHtml: renderMetaPagePicker(r.pages, carried, locale),
      }));
    }
    return metaFlash(reply, r);
  });

  app.post('/app/connect/meta/choose', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('meta')); if (!s) return reply;
    // G7 — the last step of connecting a Page: refused while connections are stopped, or (KS6) not yet approved.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const state = readMetaState(deps.sessionSecret, typeof b['state'] === 'string' ? b['state'] : undefined, Date.now());
    if (!state || state.personId !== personOf(s).id || !state.tokenCiphertext) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('meta'));
    }
    const mc = metaReady();
    const bid = parseBusinessId(s.businessId);
    if (!mc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('meta'));
    facts.evict(s.businessId);   // D — a Page connected is a setup step done
    const pageId = typeof b['page_id'] === 'string' ? b['page_id'].slice(0, 40) : '';
    const r = await completeMetaConnection(mc, {
      businessId: bid.value, by: personOf(s).name, redirectUri: metaRedirectUri(),
      userTokenCiphertext: state.tokenCiphertext, pageId,
    });
    return r.outcome === 'choose' ? channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('meta')) : metaFlash(reply, r);
  });

  /**
   * 0238 — AD SPEND. The owner turns it on from Results: a SECOND Meta login (its own configuration, `ads_read`
   * only — the Page connect above never asks for it), then one ad account chosen from those the token sees.
   * Owner only on the same decision as the Page connect (`messaging_activation`: connecting one of her Meta
   * accounts to Nomi), and the operator's stops (`connectionRefusal`) refuse start, callback and choose as they
   * refuse the Page's. The state is signed with a key of its own, so a Page connect's state never finishes this.
   * Without the ads login, every route here refuses and nothing is asked of Meta.
   */
  const ADS_COOKIE = 'yf_ads';
  const ADS_HOME = '/app/results#ad-spend';
  const adsRedirectUri = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/meta-ads/callback`;
  const adsReady = (): { login: AdsLogin; fetchImpl: AdsFetch; key: Buffer } | null =>
    deps.adsLogin && deps.adsFetch && deps.publicBaseUrl && deps.credentialKey
      ? { login: deps.adsLogin, fetchImpl: deps.adsFetch, key: deps.credentialKey } : null;
  const adsFlash = (reply: FastifyReply, key: MessageKey, params?: Record<string, string>) => flashTo(reply, ADS_HOME, key, params);

  /** The Results card: nothing without the ads login; staff told it is the owner's; the owner sees the month. */
  const adSpendCard = async (s: OwnerSession, locale: Locale, askedMonth: unknown): Promise<string> => {
    if (!adsReady()) return '';
    if (!mayDo(personOf(s), 'messaging_activation')) return renderAdSpendCard(locale, { kind: 'staff' });
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return '';
    const now = new Date();
    const view: AdSpendView = await withTenantTx(deps.db, bid.value, async (tx) => {
      const c = await liveAdConnection(tx, bid.value);
      if (!c) return { kind: 'off' as const };
      const month = chosenMonth(askedMonth, dayIn(now, c.timezone));
      return {
        kind: 'on' as const, connection: c, workspaceZone: await zoneOf(tx, bid.value), now,
        months: await spendMonths(tx, bid.value, c.adAccountId), month,
        comparison: await monthComparison(tx, bid.value, c, month), lastRead: await lastAdRead(tx, bid.value, c.id),
        openRead: await openAdRead(tx, bid.value, c.id),
      };
    });
    return renderAdSpendCard(locale, view);
  };

  app.get('/app/connect/meta-ads/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', ADS_HOME); if (!s) return reply;
    const ads = adsReady();
    if (!ads) return adsFlash(reply, 'adSpend.flash.notConfigured');
    const refused = await connectionRefusal(s.businessId);
    if (refused) return adsFlash(reply, refused);
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, ADS_COOKIE,
      mintMetaState(adsStateSecret(deps.sessionSecret), { nonce, personId: personOf(s).id, tokenCiphertext: null }, Date.now()),
      { path: '/app/connect', maxAgeSec: 600 });
    return reply.redirect(adsDialogUrl(ads.login, { redirectUri: adsRedirectUri(), state: nonce }));
  });

  app.get('/app/connect/meta-ads/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', ADS_HOME); if (!s) return reply;
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[ADS_COOKIE];
    writeCookie(reply, ADS_COOKIE, '', { path: '/app/connect', maxAgeSec: 0 });
    const ads = adsReady();
    if (!ads) return adsFlash(reply, 'adSpend.flash.notConfigured');
    const refused = await connectionRefusal(s.businessId);
    if (refused) return adsFlash(reply, refused);
    const state = readMetaState(adsStateSecret(deps.sessionSecret), cookie, Date.now());
    if (!state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameMetaNonce(q.state, state.nonce)) {
      return adsFlash(reply, 'adSpend.flash.expired');
    }
    if (q.error || typeof q.code !== 'string' || !q.code) return adsFlash(reply, 'adSpend.flash.denied');
    const ex = await exchangeAdsCode(ads.login, { code: q.code.slice(0, 2048), redirectUri: adsRedirectUri() }, ads.fetchImpl);
    if (!ex.ok) return adsFlash(reply, ex.reason === 'unavailable' ? 'adSpend.flash.unavailable' : 'adSpend.flash.denied');
    const listed = await listAdAccounts(ex.userToken, ads.fetchImpl);
    if (!listed.ok) return adsFlash(reply, listed.reason === 'unavailable' ? 'adSpend.flash.unavailable' : 'adSpend.flash.denied');
    if (listed.accounts.length === 0) return adsFlash(reply, 'adSpend.flash.noAccounts');
    const carried = mintMetaState(adsStateSecret(deps.sessionSecret),
      { nonce: state.nonce, personId: personOf(s).id, tokenCiphertext: encryptSecret(ex.userToken, ads.key) }, Date.now());
    // The address still holds Meta's (spent) code: it never leaves in a Referer.
    return reply.type('text/html; charset=utf-8').header('referrer-policy', 'no-referrer').send(page(req, {
      title: t(locale, 'adSpend.choose.title'), active: 'analytics',
      bodyHtml: renderAdAccountPicker(listed.accounts, carried, locale),
    }));
  });

  app.post('/app/connect/meta-ads/choose', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', ADS_HOME); if (!s) return reply;
    const ads = adsReady();
    if (!ads) return adsFlash(reply, 'adSpend.flash.notConfigured');
    const refused = await connectionRefusal(s.businessId);
    if (refused) return adsFlash(reply, refused);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const state = readMetaState(adsStateSecret(deps.sessionSecret), typeof b['state'] === 'string' ? b['state'] : undefined, Date.now());
    if (!state || state.personId !== personOf(s).id || !state.tokenCiphertext) return adsFlash(reply, 'adSpend.flash.expired');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return adsFlash(reply, 'adSpend.flash.expired');
    let token: string;
    try { token = decryptSecret(state.tokenCiphertext, ads.key).plain; } catch { return adsFlash(reply, 'adSpend.flash.expired'); }
    // Read again, so the account is one the token really sees — never what the form claims of it.
    const listed = await listAdAccounts(token, ads.fetchImpl);
    if (!listed.ok) return adsFlash(reply, listed.reason === 'unavailable' ? 'adSpend.flash.unavailable' : 'adSpend.flash.denied');
    const wanted = typeof b['account_id'] === 'string' ? b['account_id'] : '';
    const account = listed.accounts.find((a) => a.accountId === wanted);
    if (!account) return adsFlash(reply, 'adSpend.flash.noAccounts');
    await withTenantTx(deps.db, bid.value, (tx) => connectAdAccount(tx, bid.value, {
      adAccountId: account.accountId, name: account.name, currency: account.currency, timezone: account.timezone,
      ciphertext: encryptSecret(token, ads.key), fingerprint: credentialFingerprint(token), by: personOf(s).name,
    }));
    return adsFlash(reply, 'adSpend.flash.connected');
  });

  /** Archives the connection here; nothing is asked of Meta (the owner removes the app's access on Meta's side). */
  app.post('/app/connect/meta-ads/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', ADS_HOME); if (!s) return reply;
    if (!adsReady()) return adsFlash(reply, 'adSpend.flash.notConfigured');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return adsFlash(reply, 'adSpend.flash.notConfigured');
    await withTenantTx(deps.db, bid.value, (tx) => archiveAdConnection(tx, bid.value, personOf(s).name));
    return adsFlash(reply, 'adSpend.flash.disconnected');
  });

  /**
   * WA (0120) — a business connects its OWN WhatsApp number through Meta's
   * Embedded Signup. The Page connect's shape: owner-only on the same
   * decision as going live, the same stop and approval before anything is
   * asked of Meta, a signed state cookie tying the callback to the person who
   * pressed Connect, and — when the account holds several numbers — the
   * business token carried, encrypted, for the one round trip the choice takes.
   */
  const WA_COOKIE = 'yf_wa';
  const waRedirectUri = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/whatsapp/callback`;
  const waReady = () => (deps.waLogin && deps.publicBaseUrl && deps.credentialKey && deps.waConnect) ? deps.waConnect : null;
  const waFlash = (reply: FastifyReply, r: WaConnectOutcome): FastifyReply => {
    switch (r.outcome) {
      case 'connected':
        return channelsFlash(reply, r.nameStatus && r.nameStatus !== 'APPROVED' && r.verifiedName ? 'connect.wa.flash.connectedNamePending' : 'connect.wa.flash.connected',
          { number: r.display ?? '', verified: r.verifiedName ?? '' }, channelScreenHref('whatsapp'));
      case 'no_account': case 'no_number': case 'number_taken': case 'refused': case 'unavailable':
        return channelsFlash(reply, `connect.wa.flash.${r.outcome}`, undefined, channelScreenHref('whatsapp'));
      case 'not_configured': return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
      default: return channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('whatsapp'));
    }
  };

  app.get('/app/connect/whatsapp/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const wc = waReady();
    if (!wc || !deps.waLogin) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, WA_COOKIE,
      mintMetaState(deps.sessionSecret, { nonce, personId: personOf(s).id, tokenCiphertext: null }, Date.now()),
      { path: '/app/connect', maxAgeSec: 600 });
    return reply.redirect(waDialogUrl(deps.waLogin, { redirectUri: waRedirectUri(), state: nonce, graphVersion: wc.graphVersion }));
  });

  app.get('/app/connect/whatsapp/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const locale = localeOf(req);
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[WA_COOKIE];
    writeCookie(reply, WA_COOKIE, '', { path: '/app/connect', maxAgeSec: 0 });
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const state = readMetaState(deps.sessionSecret, cookie, Date.now());
    if (!state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameMetaNonce(q.state, state.nonce)) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('whatsapp'));
    }
    if (q.error || typeof q.code !== 'string' || !q.code) return channelsFlash(reply, 'connect.flash.denied', undefined, channelScreenHref('whatsapp'));
    const wc = waReady();
    const bid = parseBusinessId(s.businessId);
    if (!wc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
    const r = await completeWhatsAppConnection(wc, {
      businessId: bid.value, by: personOf(s).name, redirectUri: waRedirectUri(), code: q.code.slice(0, 2048),
    });
    if (r.outcome === 'choose') {
      const carried = mintMetaState(deps.sessionSecret,
        { nonce: state.nonce, personId: personOf(s).id, tokenCiphertext: r.tokenCiphertext }, Date.now());
      // R4 (item 9) — as Meta's Page picker: the address still holds the spent code, so it never leaves in a Referer.
      return reply.type('text/html; charset=utf-8').header('referrer-policy', 'no-referrer').send(page(req, {
        title: t(locale, 'connect.wa.choose.title'), active: 'channels',
        bodyHtml: renderWhatsAppNumberPicker(r.numbers, carried, r.wabaId, locale),
      }));
    }
    if (r.outcome === 'connected') facts.evict(s.businessId);   // D — a channel connected is a setup step done
    return waFlash(reply, r);
  });

  app.post('/app/connect/whatsapp/choose', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const state = readMetaState(deps.sessionSecret, typeof b['state'] === 'string' ? b['state'] : undefined, Date.now());
    if (!state || state.personId !== personOf(s).id || !state.tokenCiphertext) return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('whatsapp'));
    const wc = waReady();
    const bid = parseBusinessId(s.businessId);
    if (!wc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
    const wabaId = typeof b['waba_id'] === 'string' && /^[0-9]{5,30}$/.test(b['waba_id']) ? b['waba_id'] : '';
    const numberId = typeof b['number_id'] === 'string' ? b['number_id'].slice(0, 40) : '';
    if (!wabaId || !numberId) return channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('whatsapp'));
    const r = await completeWhatsAppConnection(wc, {
      businessId: bid.value, by: personOf(s).name, redirectUri: waRedirectUri(),
      tokenCiphertext: state.tokenCiphertext, wabaId, phoneNumberId: numberId,
    });
    if (r.outcome === 'connected') facts.evict(s.businessId);
    return r.outcome === 'choose' ? channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('whatsapp')) : waFlash(reply, r);
  });

  /**
   * WA-S — the reopening template: asked of Meta in the languages this
   * business serves (English always), and asked again where it stands. Owner
   * only, like the number itself: it is a message sent in the business's name.
   */
  const waTemplateContext = async (s: { businessId: string }) => {
    const wc = waReady();
    const bid = parseBusinessId(s.businessId);
    if (!wc || !bid.ok || !deps.credentialKey) return null;
    const account = await withTenantTx(deps.db, bid.value, (tx) => liveWhatsAppAccount(tx, bid.value));
    if (!account || account.needsAttention) return null;
    const token = whatsAppAccountToken(account, deps.credentialKey);
    return token ? { wc, bid: bid.value, account, token } : null;
  };
  app.post('/app/channels/whatsapp/templates/submit', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const c = await waTemplateContext(s);
    if (!c) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
    const biz = (await withTenantTx(deps.db, c.bid, (tx) => sql<{ name: string; served: string[] | null }>`
      select name, languages_served as served from businesses where id = ${c.bid}`.execute(tx))).rows[0];
    const have = new Map((await withTenantTx(deps.db, c.bid, (tx) => listReopenTemplates(tx, c.bid, c.account.wabaId))).map((r) => [r.language, r.status]));
    const wanted = [...new Set(['en', ...(biz?.served ?? [])].map((l) => reopenLanguageOf(l)).filter((l): l is ReopenLanguage => l !== null))]
      .filter((l) => have.get(l) !== 'APPROVED' && have.get(l) !== 'PENDING');
    let asked = 0; let unavailable = false;
    for (const language of wanted) {
      const r = await submitReopenTemplate({ wabaId: c.account.wabaId, token: c.token, graphVersion: c.wc.graphVersion, language, example: reopenParam(biz?.name ?? '') }, c.wc.fetchImpl);
      if (!r.ok && r.reason === 'unavailable') { unavailable = true; continue; }
      await withTenantTx(deps.db, c.bid, (tx) => recordSubmitted(tx, c.bid, {
        wabaId: c.account.wabaId, language, status: r.ok ? r.status : 'REJECTED', id: r.ok ? r.id : null,
        reason: r.ok ? null : r.detail, by: personOf(s).name,
      }));
      asked++;
    }
    return channelsFlash(reply, asked > 0 ? 'channel.wa.template.flash.submitted' : unavailable ? 'channel.wa.template.flash.unavailable' : 'channel.wa.template.flash.nothing',
      { n: String(asked) }, channelScreenHref('whatsapp'));
  });
  app.post('/app/channels/whatsapp/templates/check', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const c = await waTemplateContext(s);
    if (!c) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('whatsapp'));
    const statuses = await reopenTemplateStatuses({ wabaId: c.account.wabaId, token: c.token, graphVersion: c.wc.graphVersion }, c.wc.fetchImpl);
    if (statuses === null) return channelsFlash(reply, 'channel.wa.template.flash.unavailable', undefined, channelScreenHref('whatsapp'));
    await withTenantTx(deps.db, c.bid, (tx) => recordStatuses(tx, c.bid, c.account.wabaId, statuses));
    return channelsFlash(reply, 'channel.wa.template.flash.checked', undefined, channelScreenHref('whatsapp'));
  });

  app.post('/app/connect/whatsapp/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('whatsapp')); if (!s) return reply;
    const wc = waReady();
    const bid = parseBusinessId(s.businessId);
    const done = wc !== null && bid.ok && await disconnectWhatsAppAccount(wc, { businessId: bid.value, by: personOf(s).name });
    facts.evict(s.businessId);
    return channelsFlash(reply, done ? 'connect.wa.flash.disconnected' : 'connect.flash.rejected', undefined, channelScreenHref('whatsapp'));
  });

  /**
   * 0215 — a business connects its OWN TikTok account (docs/TIKTOK-CHANNEL.md, surface A): owner only, under the same
   * decision as activating messaging, behind the operator's stop and the first-connection approval. TikTok's own page
   * asks for the permissions; the state cookie ties the callback to the person who pressed Connect.
   */
  const TIKTOK_COOKIE = 'yf_tiktok';
  const tiktokRedirectUri = () => `${(deps.publicBaseUrl ?? '').replace(/\/$/, '')}/app/connect/tiktok/callback`;
  function tiktokReady(): TikTokConnectDeps | null {
    return deps.tiktokConnect?.app && deps.tiktokConnect.credentialKey && deps.publicBaseUrl ? deps.tiktokConnect : null;
  }
  app.get('/app/connect/tiktok/start', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('tiktok')); if (!s) return reply;
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused, undefined, channelScreenHref('tiktok'));
    const tc = tiktokReady();
    if (!tc || !tc.app) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('tiktok'));
    const nonce = randomBytes(24).toString('base64url');
    writeCookie(reply, TIKTOK_COOKIE, mintOAuthState(deps.sessionSecret, { provider: 'google', verifier: '', nonce, personId: personOf(s).id }, Date.now()),
      { path: '/app/connect/tiktok', maxAgeSec: 600 });
    return reply.redirect(tiktokAuthorizeUrl(tc.app, nonce));
  });
  app.get('/app/connect/tiktok/callback', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('tiktok')); if (!s) return reply;
    const q = req.query as { code?: string; state?: string; error?: string };
    const cookie = parseCookies(req.headers.cookie)[TIKTOK_COOKIE];
    writeCookie(reply, TIKTOK_COOKIE, '', { path: '/app/connect/tiktok', maxAgeSec: 0 });   // used once, whatever happens
    // Stopped while she was on TikTok's page (or not approved): nothing is connected.
    const refused = await connectionRefusal(s.businessId);
    if (refused) return channelsFlash(reply, refused, undefined, channelScreenHref('tiktok'));
    const state = readOAuthState(deps.sessionSecret, cookie, Date.now());
    if (!state || state.personId !== personOf(s).id || typeof q.state !== 'string' || !sameNonce(q.state, state.nonce)) {
      return channelsFlash(reply, 'connect.flash.expired', undefined, channelScreenHref('tiktok'));
    }
    if (q.error || typeof q.code !== 'string' || !q.code) return channelsFlash(reply, 'connect.flash.denied', undefined, channelScreenHref('tiktok'));
    const tc = tiktokReady();
    const bid = parseBusinessId(s.businessId);
    if (!tc || !bid.ok) return channelsFlash(reply, 'connect.flash.not_configured', undefined, channelScreenHref('tiktok'));
    const r = await completeTikTokConnection(tc, { businessId: bid.value, by: personOf(s).name, code: q.code.slice(0, 2048), redirectUri: tiktokRedirectUri() });
    facts.evict(s.businessId);   // a place customers write: a setup step
    // The address still holds TikTok's code (spent above, once): it never leaves in a Referer.
    reply.header('referrer-policy', 'no-referrer');
    return r.outcome === 'connected' ? channelsFlash(reply, 'connect.tiktok.flash.connected', undefined, channelScreenHref('tiktok'))
      : r.outcome === 'rejected' ? channelsFlash(reply, 'connect.flash.rejected', undefined, channelScreenHref('tiktok'))
      : channelsFlash(reply, `connect.tiktok.flash.${r.outcome}`, undefined, channelScreenHref('tiktok'));
  });
  app.post('/app/connect/tiktok/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('tiktok')); if (!s) return reply;
    const tc = deps.tiktokConnect ?? null;
    const bid = parseBusinessId(s.businessId);
    const done = tc !== null && bid.ok ? await disconnectTikTokAccount(tc, { businessId: bid.value, by: personOf(s).name }) : null;
    facts.evict(s.businessId);
    return channelsFlash(reply, !done ? 'connect.flash.rejected' : done.givenBack ? 'connect.tiktok.flash.disconnected' : 'connect.tiktok.flash.disconnectedHere',
      undefined, channelScreenHref('tiktok'));
  });

  app.post('/app/connect/meta/disconnect', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', channelScreenHref('meta')); if (!s) return reply;
    const mc = metaReady();
    const bid = parseBusinessId(s.businessId);
    const done = mc !== null && bid.ok && await disconnectMetaAccount(mc, { businessId: bid.value, by: personOf(s).name });
    facts.evict(s.businessId);
    return channelsFlash(reply, done ? 'connect.meta.flash.disconnected' : 'connect.flash.rejected', undefined, channelScreenHref('meta'));
  });

  /**
   * C5 — prospecting. The key is hers (owner-only, on the `outreach` action: it
   * is how she reaches people who never wrote first); searching, adding someone
   * and looking up a company are anyone's, with the name recorded — each costs a
   * credit only where its button says so.
   */
  const prospectDeps = (): ProspectDeps => ({
    db: deps.db, now: () => new Date(),
    credentialKey: deps.credentialKey ?? null, sourceFor: deps.prospectSourceFor ?? null,
  });

  app.get('/app/customers/outreach', customerTool('nav.contacts', async (sess, req, locale, reply) => {
    const view = await loadContacts(deps.db, sess.businessId, deps.templateState ?? 'none');
    const bid = parseBusinessId(sess.businessId);
    const pd = prospectDeps();
    const [companies, status] = bid.ok ? await Promise.all([
      enrichmentsFor(pd, bid.value, view.contacts.filter((c) => c.channel === 'email').map((c) => c.identity)),
      keyStatus(pd, bid.value),
    ]) : [new Map(), { kind: 'none' } as const];
    // Phase 9 (V1-544) — the search and the page, from the address.
    const q = req.query as { q?: unknown; page?: unknown };
    return renderContacts({
      ...view, companies,
      canLookUp: status.kind === 'stored' && status.readable && deps.prospectSourceFor !== undefined,
      query: typeof q.q === 'string' ? q.q : '', page: typeof q.page === 'string' && /^\d{1,4}$/.test(q.page) ? Number(q.page) : 1,
    }, locale, takeFlash(req, reply));
  }));

  app.post('/app/contacts/lookup', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return contactsBack(reply, 'failed');
    const r = await lookUpCompany(prospectDeps(), {
      businessId: bid.value, by: personOf(s).name,
      address: String((req.body as { identity?: unknown } | undefined)?.identity ?? ''),
    });
    return flashTo(reply, '/app/contacts',
      r === 'found' || r === 'not_found' || r === 'reused' || r === 'personal' || r === 'not_an_email'
        ? `contacts.lookup.flash.${r}` as MessageKey
        : failureKey(r));
  });

  app.get('/app/customers/outreach/find', customerTool('nav.prospects', async (sess, req, locale, reply) => {
    const bid = parseBusinessId(sess.businessId);
    if (!bid.ok) return '';
    const pd = prospectDeps();
    const status = await keyStatus(pd, bid.value);
    const filter = filterFromQuery(req.query as Record<string, unknown>);
    const outcome = filter && status.kind === 'stored' && status.readable
      ? await searchProspects(pd, { businessId: bid.value, filter }) : null;
    return renderProspects({ status, filter, outcome }, locale, takeFlash(req, reply), personOf(sess));
  }));

  const prospectsBack = (reply: FastifyReply, key: string, back = '') =>
    flashTo(reply, `/app/prospects${/^\?[A-Za-z0-9%&=._+-]*$/.test(back) ? back : ''}`, key as MessageKey);

  app.post('/app/prospects/key', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'outreach', '/app/prospects'); if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return prospectsBack(reply, 'prospects.flash.failed');
    const r = await saveKey(prospectDeps(), {
      businessId: bid.value, by: personOf(s).name,
      apiKey: String((req.body as { apiKey?: unknown } | undefined)?.apiKey ?? ''),
    });
    return prospectsBack(reply, r === 'saved' ? 'prospects.flash.saved'
      : r === 'invalid' ? 'prospects.flash.invalid' : 'prospects.noSource.no_key_store');
  });

  app.post('/app/prospects/key/remove', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'outreach', '/app/prospects'); if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return prospectsBack(reply, 'prospects.flash.failed');
    const done = await removeKey(prospectDeps(), { businessId: bid.value, by: personOf(s).name });
    return prospectsBack(reply, done ? 'prospects.flash.removed' : 'prospects.flash.failed');
  });

  app.post('/app/prospects/add', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).trim() : '');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !str('sourceId') || !str('name')) return prospectsBack(reply, 'prospects.flash.failed');
    const r = await addProspect(prospectDeps(), {
      businessId: bid.value, by: personOf(s).name, sourceId: str('sourceId').slice(0, 64),
      name: str('name'), title: str('title') || null, organization: str('organization') || null,
    });
    const back = str('back');
    if (r === 'added' || r === 'exists' || r === 'not_found') {
      return prospectsBack(reply, `prospects.flash.${r}`, back);
    }
    return prospectsBack(reply, failureKey(r), back);
  });

  const contactsBack = (reply: FastifyReply, r: ContactsFlash) =>
    flashTo(reply, '/app/contacts', `contacts.flash.${r}` as MessageKey);

  app.post('/app/contacts', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    return contactsBack(reply, await addContactFrom(deps.db, s.businessId, {
      channel: b['channel'], identity: b['identity'], name: b['name'], company: b['company'],
      by: personOf(s).name,
    }));
  });

  app.post('/app/contacts/consent', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    return contactsBack(reply, await attestConsent(deps.db, s.businessId, {
      channel: b['channel'], identity: b['identity'], note: b['note'], by: personOf(s).name,
    }));
  });

  // Permanent, so it takes two presses. The row links here; this page posts.
  app.get('/app/customers/outreach/suppress', customerTool('nav.contacts', async (sess, req, locale, reply) => {
    const q = req.query as { channel?: string; identity?: string };
    const found = (await loadContacts(deps.db, sess.businessId)).contacts
      .find((c) => c.channel === q.channel && c.identity === q.identity);
    // Phase 9 (V1-556) — an address that names nobody on the list says so.
    if (!found) return renderContacts(await loadContacts(deps.db, sess.businessId, deps.templateState ?? 'none'), locale, saidFlash(locale, 'contacts.said.notOnList'));
    return renderSuppressConfirm(found, locale);
  }));

  app.post('/app/contacts/suppress', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    return contactsBack(reply, await suppressIdentity(deps.db, s.businessId, {
      channel: b['channel'], identity: b['identity'], reason: b['reason'], detail: b['detail'],
    }));
  });

  /**
   * C4.a — she writes to someone who has not written to her.
   *
   * The page opens only for a buyer the gate has just said yes to — the same
   * `reachOf` the row's button was drawn from — so it never offers a send it
   * already knows will be refused. Anyone else lands back on the list, where his
   * row already says why.
   *
   * NOT owner-only, for M38's reason: the person who took the card is the person
   * who knows him, and the message carries the name of whoever sends it. What
   * IS owner-only is the switch that lets anyone write first at all.
   */
  app.get('/app/customers/outreach/write', customerTool('nav.contacts', async (sess, req, locale, reply) => {
    const q = req.query as { channel?: string; identity?: string };
    const view = await loadContacts(deps.db, sess.businessId, deps.templateState ?? 'none');
    const found = view.contacts.find((c) => c.channel === q.channel && c.identity === q.identity);
    // Phase 9 (V1-554) — nobody by that address, or someone a first message
    // cannot reach from here (it goes by e-mail only): said, not a silent list.
    if (!found) return renderContacts(view, locale, saidFlash(locale, 'contacts.said.notOnList'));
    if (found.channel !== 'email') return renderContacts(view, locale, saidFlash(locale, 'contacts.said.emailOnly'));
    // Deployment mode has no outbound worker at all (src/main.ts): a row queued
    // here would sit until messaging is switched on and then leave, days after
    // she wrote it. Said now, before she types, rather than after.
    if (!messagingEnabled) return renderContacts(view, locale, saidFlash(locale, 'contacts.flash.notLive'));
    const reach = reachOf(view, found);
    if (!reach.ok) {
      return renderContacts(view, locale, saidFlash(locale, `refused.why.${reach.error}` as MessageKey));
    }
    return renderWriteFirst(found, locale);
  }));

  app.post('/app/contacts/write', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const str = (k: string): string => (typeof b[k] === 'string' ? b[k] as string : '');
    if (!bid.ok || b['channel'] !== 'email') return contactsBack(reply, 'failed');
    if (!messagingEnabled) {
      return flashTo(reply, '/app/contacts', 'contacts.flash.notLive');
    }

    const found = (await loadContacts(deps.db, s.businessId)).contacts
      .find((c) => c.channel === 'email' && c.identity === str('identity').trim().toLowerCase());
    const r = await writeFirst(
      {
        db: deps.db, now: () => new Date(),
        kickDrive: deps.kickDrive ?? (async () => {}),
        templateState: deps.templateState ?? 'none',
      },
      {
        businessId: bid.value, channel: 'email', identity: str('identity'),
        subject: str('subject').slice(0, 200), body: str('body').slice(0, 5000),
        actor: personOf(s).id, displayName: found?.displayName ?? null,
      },
    );

    if (r.outcome === 'queued' && r.conversationId) {
      return flashTo(reply, conversationUrl(r.conversationId), 'contacts.flash.queued');
    }
    // Her words come back to her when the fault is in the form, not in him.
    if (r.outcome === 'empty' && found) {
      return reply.type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'nav.contacts'), active: 'contacts',
        bodyHtml: renderWriteFirst(found, locale, {
          draft: { subject: str('subject'), body: str('body') },
          flash: saidFlash(locale, 'contacts.flash.empty'),
        }),
      }));
    }
    return flashTo(reply, '/app/contacts',
      r.outcome === 'empty' || r.outcome === 'no_channel'
        || r.outcome === 'missing' || r.outcome === 'not_an_email' || r.outcome === 'not_a_phone'
        ? `contacts.flash.${r.outcome}` as MessageKey
        // The outreach gate's own refusal, in the words his row already uses.
        : `refused.why.${r.outcome}` as MessageKey);
  });

  /**
   * C4.b — a first e-mail and its follow-ups. See `./sequences.ts` for who may
   * do what: writing, adding someone and stopping are anyone's, with the name
   * recorded; approving and taking out of use are hers.
   */
  const seqBack = (reply: FastifyReply, id: string | null, f: SequenceFlash) =>
    flashTo(reply, `/app/sequences${id ? `/${encodeURIComponent(id)}` : ''}`, `seq.flash.${f}` as MessageKey);
  const seqId = (req: FastifyRequest) => (req.params as { id: string }).id;
  const sequenceDeps = () => ({
    db: deps.db, now: () => new Date(), templateState: deps.templateState ?? 'none',
    kickDrive: deps.kickDrive ?? (async () => {}),
    // Enrolling sends nothing; the sweep in src/main.ts is what decides this.
    repliesObservable: false,
  });

  app.get('/app/customers/outreach/sequences', customerTool('nav.sequences', async (sess, req, locale, reply) => {
    // Phase 9 (V1-564) — who could be added today: the SAME `reachOf` the contacts page and the enrol list use.
    const view = await loadContacts(deps.db, sess.businessId, deps.templateState ?? 'none');
    const ready = view.contacts.filter((c) => c.channel === 'email' && reachOf(view, c).ok).length;
    return renderSequenceList(await loadSequenceList(deps.db, sess.businessId), locale, takeFlash(req, reply), { ready });
  }));

  app.post('/app/sequences', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const r = await createSequenceFrom(deps.db, s.businessId, {
      name: (req.body as { name?: unknown } | undefined)?.name, by: personOf(s).name,
    });
    return seqBack(reply, r.id, r.flash);
  });

  app.get('/app/customers/outreach/sequences/:id', customerTool('nav.sequences', async (sess, req, locale, reply) => {
    const d = await loadSequenceDetail(deps.db, sess.businessId, seqId(req));
    if (!d) return renderSequenceList(await loadSequenceList(deps.db, sess.businessId), locale, null);
    // Who could be added right now: the SAME `reachOf` her contact list draws
    // its "write to them" button from, so the two pages cannot offer different
    // people. Only computed where adding is possible.
    const view = d.state === 'approved'
      ? await loadContacts(deps.db, sess.businessId, deps.templateState ?? 'none') : null;
    const eligible = view ? view.contacts.filter((c) => c.channel === 'email' && reachOf(view, c).ok) : [];
    return renderSequenceDetail(d, locale, takeFlash(req, reply), {
      viewer: personOf(sess), eligible, messagingEnabled,
    });
  }));

  app.post('/app/sequences/:id/steps', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const f = await addStepFrom(deps.db, s.businessId, seqId(req), (req.body ?? {}) as Record<string, unknown>);
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/sequences/:id/steps/:position', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const position = Number((req.params as { position: string }).position);
    const f = await updateStepFrom(deps.db, s.businessId, seqId(req), position, (req.body ?? {}) as Record<string, unknown>);
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/sequences/:id/approve', async (req, reply) => {
    const back = `/app/sequences/${encodeURIComponent(seqId(req))}`;
    const s = await ownerOnly(req, reply, 'outreach', back); if (!s) return reply;
    const f = await approveSequenceFrom(deps.db, s.businessId, seqId(req), {
      fingerprint: (req.body as { fingerprint?: unknown } | undefined)?.fingerprint, by: personOf(s).name,
    });
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/sequences/:id/archive', async (req, reply) => {
    const back = `/app/sequences/${encodeURIComponent(seqId(req))}`;
    const s = await ownerOnly(req, reply, 'outreach', back); if (!s) return reply;
    const f = await archiveSequenceById(deps.db, s.businessId, seqId(req));
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/sequences/:id/enroll', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return seqBack(reply, seqId(req), 'failed');
    // Same reason as the write page: no outbound worker, no follow-ups.
    if (!messagingEnabled) return seqBack(reply, seqId(req), 'notLive');
    const r = await enroll(sequenceDeps(), {
      businessId: bid.value, sequenceId: seqId(req), by: personOf(s).name,
      identity: String((req.body as { identity?: unknown } | undefined)?.identity ?? ''),
    });
    return flashTo(reply, `/app/sequences/${encodeURIComponent(seqId(req))}`,
      r === 'enrolled' || r === 'already' || r === 'not_approved'
        ? `seq.flash.${r === 'not_approved' ? 'notApproved' : r}` as MessageKey
        : r === 'missing' || r === 'not_an_email' || r === 'not_a_phone'
          ? `contacts.flash.${r}` as MessageKey
          : `refused.why.${r}` as MessageKey);
  });

  // 0051 — a follow-up waiting for someone who has looked in her own inbox.
  app.post('/app/sequences/:id/enrollments/:eid/confirm', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const f = await confirmFollowUpById(deps.db, s.businessId, (req.params as { eid: string }).eid,
      (req.body as { position?: unknown } | undefined)?.position, personOf(s).name);
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/sequences/:id/enrollments/:eid/stop', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const f = await stopEnrollmentById(deps.db, s.businessId, (req.params as { eid: string }).eid);
    return seqBack(reply, seqId(req), f);
  });

  app.post('/app/contacts/:id/archive', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    return contactsBack(reply,
      await archiveContactById(deps.db, s.businessId, (req.params as { id: string }).id));
  });

  // G6 — her terms on a proforma. Owner-only under the price-rules decision:
  // staff negotiate inside her commercial terms, they do not set them.
  // Rule 104 — the terms are a section of How you sell: the older page's address opens it there.
  app.get('/app/settings/business/terms', movedPage(`${SELLING_PAGE}#terms`));

  app.post('/app/settings/terms', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', '/app/settings/terms');
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const r = await saveTerms(deps.db, s.businessId, {
      payment: b['payment'] ?? null, incoterm: b['incoterm'] ?? null,
      actor: personOf(s).id, now: new Date(),
    });
    const kept = keptFrom(locale, `terms.flash.${r.code}`, b);
    if (kept) return sentBack(req, reply, 'settings', await sellingBody(s, locale, null, kept));
    return flashTo(reply, `${SELLING_PAGE}#terms`, `terms.flash.${r.code}` as MessageKey);
  });

  // M45 — samples. Her two facts, and the buyers waiting on them.
  // Rule 104 — the sample policy is a section of How you sell: the older page's address opens it there.
  app.get('/app/settings/business/samples', movedPage(`${SELLING_PAGE}#samples`));
  app.get('/app/customers/samples', authed('customers', async (sess, req, locale, reply) =>
    customerArea(renderSampleRequests(await loadSamples(deps.db, sess.businessId), locale, takeFlash(req, reply), new Date()), locale, 'samples')));

  app.post('/app/settings/samples', async (req, reply) => {
    // Phase 4 — what a sample costs is a price. Recording an address or
    // marking one sent (below) stays the job of whoever handles it.
    const s = await ownerOnly(req, reply, 'price_rules', '/app/settings/samples');
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const r = await saveSamplePolicy(deps.db, s.businessId, {
      price: b['price'] ?? null, credited: b['credited'] === 'on', now: new Date(),
    });
    const kept = keptFrom(locale, `samples.flash.${r.code}`, b);
    if (kept) return sentBack(req, reply, 'settings', await sellingBody(s, locale, null, kept));
    return flashTo(reply, `${SELLING_PAGE}#samples`, `samples.flash.${r.code}` as MessageKey);
  });

  app.post('/app/settings/samples/:id/address', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const address = String((req.body as { address?: string } | undefined)?.address ?? '');
    const r = await saveSampleAddress(deps.db, s.businessId, (req.params as { id: string }).id, address);
    return flashTo(reply, '/app/customers/samples', r.code === 'saved' ? 'samples.flash.address' : 'samples.flash.failed');
  });

  app.post('/app/settings/samples/:id/handled', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const r = await markSampleHandled(deps.db, s.businessId, (req.params as { id: string }).id, personOf(s).id, new Date());
    return flashTo(reply, '/app/customers/samples', r.code === 'done' ? 'samples.flash.done' : 'samples.flash.failed');
  });

  app.post('/app/settings/forbidden/:id/remove', async (req, reply) => {
    const sess = sessionOf(req);
    if (!sess) return reply.redirect('/login');
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const r = await removeForbidden(deps.db, sess.businessId, id);
    return r.code === 'removed'
      ? flashTo(reply, WORDS, 'forbidden.flash.removed', undefined, `/app/settings/forbidden/${id}/restore`)
      : flashTo(reply, WORDS, `forbidden.flash.${r.code}` as MessageKey);
  });

  // Phase 5 — Undo, from the notice that followed removing a word.
  app.post('/app/settings/forbidden/:id/restore', async (req, reply) => {
    const sess = sessionOf(req);
    if (!sess) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const r = UUID.test(id) ? await restoreForbidden(deps.db, sess.businessId, id) : { code: 'failed' as const };
    return flashTo(reply, WORDS, r.code === 'restored' ? 'forbidden.flash.restored' : 'forbidden.flash.failed');
  });

  app.post('/app/settings', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    // Rule 104 — a tab opened before the overhaul may still post the time zone alone here. It carries no profile, so it
    // saves the zone (its one home now: Hours and closures) and nothing else. A form that carries the profile's name
    // is the whole profile, and is checked whole, as it always was.
    if (b['name'] === undefined && typeof b['zone'] === 'string' && b['zone'] !== '') {
      const zoneSaved = await saveZone(deps.db, s.businessId, b['zone']);
      facts.evict(s.businessId);
      return flashTo(reply, HOURS_PAGE, zoneSaved === 'saved' ? 'ws.flash.saved' : 'settings.flash.zoneInvalid');
    }
    const input = {
      name: String(b['name'] ?? ''), description: String(b['description'] ?? ''),
      location: String(b['location'] ?? ''), workingHours: String(b['working_hours'] ?? ''),
      contactEmail: String(b['contact_email'] ?? ''), contactPhone: String(b['contact_phone'] ?? ''),
      languagesServed: SERVED_LANGUAGES.filter((l) => b[`lang_${l}`] !== undefined),
      // 0133 — only when the form carries it: a form without the field leaves the address as it is.
      ...(typeof b['postal_address'] === 'string' ? { postalAddress: b['postal_address'] } : {}),
    };
    const r = await saveBusinessProfile(deps.db, s.businessId, input, personOf(s).id);
    facts.evict(s.businessId);   // D — a complete profile is a setup step done
    if (r.code === 'saved') {
      // Phase 3 — the profile page is ONE form: the zone and the currency ride
      // with it. Each keeps its own rule: any zone this build knows; the
      // currency only from the owner, and only until the first price is set.
      if (typeof b['zone'] === 'string' && b['zone'] !== '') {
        if ((await saveZone(deps.db, s.businessId, b['zone'])) !== 'saved') {
          return flashTo(reply, '/app/settings/profile#zone', 'settings.flash.zoneInvalid');
        }
        facts.evict(s.businessId);
      }
      if (typeof b['currency'] === 'string' && b['currency'] !== '' && personOf(s).isOwner) {
        const c = await saveCurrency(deps.db, s.businessId, b['currency']);
        if (c !== 'saved') return flashTo(reply, '/app/settings/profile#zone', c === 'fixed' ? 'settings.flash.currencyFixed' : 'settings.flash.currencyInvalid');
      }
      return flashTo(reply, '/app/settings/profile', 'settings.flash.profileSaved');
    }
    // M20.4 (F-07) — a rejected save re-RENDERS the owner's own submission with
    // the bad field marked. Redirecting would reload from the database and throw
    // away everything she typed, which is the M21 defect.
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'settingsArea.profile'), active: 'settings',
      bodyHtml: await profileBody(s, locale, saidFlash(locale, 'settings.flash.profileFix'), { draft: {
        name: input.name, description: input.description, location: input.location,
        workingHours: input.workingHours, contactEmail: input.contactEmail,
        contactPhone: input.contactPhone, languagesServed: input.languagesServed,
        ...(input.postalAddress !== undefined ? { postalAddress: input.postalAddress } : {}),
      }, errors: r.errors }, r.errors.name ? 'details' : r.errors.description || r.errors.location ? 'main' : 'contact'),
    }));
  });

  /**
   * E2 (0206) — the business's ICE, IF and RC with its court: the owner's (the identity the books and the FEC carry).
   * A refused field is said under it, with everything typed still in the form.
   */
  app.post('/app/settings/identifiers', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'business_identifiers', '/app/settings/profile#identifiers');
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const input = { ice: String(b['ice'] ?? ''), taxId: String(b['tax_id'] ?? ''), rc: String(b['rc'] ?? ''), rcCourt: String(b['rc_court'] ?? '') };
    const r = await saveIdentifiers(deps.db, s.businessId, input, personOf(s).id);
    if (r.code === 'saved') return flashTo(reply, `${PROFILE_DETAILS_PAGE}#identifiers`, 'settings.flash.identifiersSaved');
    return reply.code(422).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'settingsArea.profile'), active: 'settings',
      bodyHtml: await profileBody(s, locale, saidFlash(locale, 'settings.flash.profileFix'), { ids: { draft: input, errors: r.errors } }, 'details'),
    }));
  });

  // ── M13/M14 Factory Knowledge: ops overview + teach/correct ────────────────
  // The Knowledge surface leads with a READ-ONLY operations view (M14) — the
  // weekly report, questions to answer (derived gaps), recent changes — then
  // the teach surface (M13). All numbers are real counts; no invented metrics.
  /** The knowledge page; `kept` (phase 6) — a page that came to nothing, said under its own form. */
  app.get('/app/knowledge',movedPage('/app/assistant/knowledge'));
  app.get('/app/knowledge/from-page/:id',(req,reply)=>movedPage('/app/assistant/knowledge/readings/'+encodeURIComponent((req.params as {id:string}).id))(req,reply));
  app.get('/app/knowledge/from-page/:id/again',(req,reply)=>movedPage('/app/assistant/knowledge/readings/'+encodeURIComponent((req.params as {id:string}).id)+'/again')(req,reply));
  app.get('/app/knowledge/:id',(req,reply)=>movedPage('/app/assistant/knowledge/products/'+encodeURIComponent((req.params as {id:string}).id))(req,reply));
  const knowledgeFrom=(req:FastifyRequest,fallback='/app/assistant/knowledge?view=facts')=>assistantReturnHref(((req.method==='POST'?req.body:req.query) as {from?:unknown}|undefined)?.from,fallback);
  const readingReturn=(req:FastifyRequest,id:string)=>{const from=knowledgeFrom(req,'');return '/app/assistant/knowledge/readings/'+encodeURIComponent(id)+(from?'?from='+encodeURIComponent(from):'');};
  const knowledgeBody = async (s: OwnerSession, req: FastifyRequest, reply: FastifyReply, locale: Locale, kept: PageFactsKept | null = null,
    intake: { readonly fileError?: DocumentRefusal | PageFactsRefusal | null; readonly siteError?: PageFactsRefusal | null; readonly site?: string } | null = null,
    asked: AskAnswer | null = null) => {
    const query=(req.query??{}) as {range?:unknown;teach?:unknown;view?:unknown;q?:unknown;state?:unknown;page?:unknown;open?:unknown};
    const range=parseKnowledgeRange(typeof query.range==='string'?query.range:undefined);
    const prefill=typeof query.teach==='string'?query.teach:'';
    const view=kept?'readings':prefill?'facts':knowledgeView(query.view);
    const q=typeof query.q==='string'?query.q.slice(0,200):'';
    const state=typeof query.state==='string'?query.state:view==='products'?'active':'all';
    const bid=parseBusinessId(s.businessId);if(!bid.ok)return missingPage(locale,t(locale,'knowledge.empty'),{href:'/app/assistant',label:t(locale,'nav.assistant')});
    const [ops,pages,given]=await Promise.all([
      loadKnowledgeOps(deps.db,s.businessId,range),
      withTenantTx(deps.db,bid.value,async tx=>({
        products:await readKnowledgeProductsPage(tx,bid.value,{page:Number(query.page),q,...(state==='all'||state==='inactive'?{state}: {})}),
        facts:await readKnowledgeFactsPage(tx,bid.value,{page:Number(query.page),q}),
        readings:await readKnowledgeReadingsPage(tx,bid.value,{page:Number(query.page),q,...(state==='pending'||state==='approved'||state==='replaced'?{state}: {})}),
        // Jury fix D7b — the questions customers of this kind usually ask.
        starter:await loadStarter(tx,bid.value),
      })),
      withTenantTx(deps.db,bid.value,tx=>answerSuggestions(tx,bid.value,new Date(),TAUGHT_KNOWN_MIN_RELEVANCE)),
    ]);
    const returnHref=assistantReturnHref(req.url,'/app/assistant/knowledge?view='+view);
    return renderAssistantKnowledge(locale,{view,q,state,range,prefill,returnHref,...pages,ask:renderAskBox(locale,asked),open:knowledgeOpen(query.open),readingOpen:kept!==null||intake!==null,flash:kept||intake?null:takeFlash(req,reply),
      gaps:renderKnowledgeOps(ops,locale,new Date(),null,{embedded:true}),starter:renderStarterPack(pages.starter,locale),suggestions:renderAnswerSuggestions(locale,given,{...personOf(s),isOwner:await mayNow(s,'answers_given')},new Date()),period:renderKnowledgePeriod(ops,locale,new Date()),
      readingForm:deps.pageFactsReader?renderPageFactsForm(locale,kept)+renderIntakeForms(locale,{pdf:Boolean(deps.pdfReadable&&deps.pageTranscriber),...intake}):(kept?`<p role="alert">${esc(t(locale,`pageFacts.refused.${kept.reason}` as MessageKey))}</p>`:'')+`<p>${esc(t(locale,'assistantKnowledge.readerUnavailable'))}</p><a href="/app/assistant/knowledge?view=facts&amp;open=teach#teach">${esc(t(locale,'assistantArea.teach'))}</a>`,
    });
  };
  app.get('/app/assistant/knowledge', authed('knowledge', async (s, req, locale, reply) => {
    return knowledgeBody(s, req, reply, locale);
  }));
  /**
   * Jury fix D9 — "Ask it as a customer": the answer is drawn on the page that answers the POST (it is never kept, so
   * there is nothing to redirect to). Anyone who teaches may ask; the calls are paid, within the day's allowance.
   */
  /**
   * Jury fix J4 — the free first look (STRAT-28, STRAT-M6): before any card or channel, the owner pastes a few real
   * customer messages and sees the drafts. Drawn on the page that answers the POST (nothing is kept to redirect to);
   * the "Would you send this?" answers are the one thing kept (0264). Anyone who teaches may use it, as "Ask it as a
   * customer"; the calls are paid, within the day's allowance.
   */
  const lookCounts = (s: { businessId: string }) => {
    const b = parseBusinessId(s.businessId);
    return b.ok ? withTenantTx(deps.db, b.value, (tx) => verdictCounts(tx)) : Promise.resolve({ asIs: 0, smallEdit: 0, rewrite: 0 });
  };
  app.get(LOOK_PATH, authed('knowledge', async (s, req, locale, reply) =>
    renderFirstLook(locale, { input: null, result: null, counts: await lookCounts(s), flash: takeFlash(req, reply) })));
  app.post(LOOK_PATH, authed('knowledge', async (s, req, locale) => {
    const b = (req.body ?? {}) as { messages?: unknown; products?: unknown };
    const input = { messages: String(b.messages ?? '').slice(0, 4000), products: String(b.products ?? '').slice(0, 4000) };
    const result: FirstLookResult = !deps.firstLook ? { ok: false, reason: 'unavailable' } : await deps.firstLook(s.businessId, input);
    return renderFirstLook(locale, { input, result, counts: await lookCounts(s), flash: null });
  }));
  app.post(LOOK_VERDICT_PATH, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const n = Math.min(5, Math.max(0, Number.parseInt(String(b['n'] ?? '0'), 10) || 0));
    const rows: VerdictRow[] = [];
    for (let i = 0; i < n; i++) {
      const v = String(b[`v${i}`] ?? '');
      if (!(VERDICTS as readonly string[]).includes(v)) continue;
      rows.push({ verdict: v as Verdict, handed: String(b[`h${i}`] ?? '') === '1', path: String(b[`p${i}`] ?? '').replace(/[^a-z_]/g, '').slice(0, 40) });
    }
    if (!bid.ok || rows.length === 0) return flashTo(reply, LOOK_PATH, 'j4.flash.none');
    await withTenantTx(deps.db, bid.value, (tx) => recordVerdicts(tx, bid.value, personOf(s).id, rows));
    return flashTo(reply, LOOK_PATH, 'j4.flash.saved');
  });

  app.post(ASK_PATH, authed('knowledge', async (s, req, locale, reply) => {
    const question = askedQuestion((req.body as { question?: unknown } | undefined)?.question).slice(0, QUESTION_MAX + 1);
    const asked: AskAnswer = !question ? { ok: false, question, reason: 'empty' }
      : !deps.askAsCustomer ? { ok: false, question, reason: 'unavailable' }
      : await deps.askAsCustomer(s.businessId, question);
    return knowledgeBody(s, req, reply, locale, null, null, asked);
  }));

  /**
   * EXT — a page of her site, proposed as facts; nothing written until she
   * ticks lines. Teaching facts is everyone's work (rule 11), and so is this.
   */
  app.post('/app/knowledge/from-page', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as { address?: string; text?: string };
    const out = await startPageFacts(deps.db, s.businessId, personOf(s).name, {
      fetcher: deps.storeFetcher ?? publicFetcher, reader: deps.pageFactsReader,
      spent: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
    }, { address: String(b.address ?? ''), text: String(b.text ?? '') });
    // B19 — a page already read and still waiting for her ticks opens that reading, and says so; 0220 — so does one
    // she approved, where reading it again is its own step (what it uses of the allowance is shown first).
    if (out.ok) return out.again === 'waiting' ? flashTo(reply, `/app/assistant/knowledge/readings/${out.id}`, 'pageFacts.flash.again')
      : out.again === 'approved' ? flashTo(reply, `/app/assistant/knowledge/readings/${out.id}`, 'pageFacts.flash.readBefore')
      : reply.redirect(`/app/assistant/knowledge/readings/${out.id}`, 303);
    // Phase 6 — the knowledge page again, the reason under the form and what was typed still in it.
    return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.knowledge'), active: 'knowledge',
      bodyHtml: await knowledgeBody(s, req, reply, locale, { address: String(b.address ?? ''), text: String(b.text ?? ''), reason: out.reason }),
    }));
  });
  /**
   * Jury fix D11 (AGENT-12, AGENT-M1) — THE WHOLE SITE. The GET lists the site's pages (its home page fetched, no model
   * asked: free); the POST reads the ones she ticked, each as one page always was. Everyone's work, as a page is.
   */
  const sitePage = (req: FastifyRequest, locale: Locale, bodyHtml: string) => page(req, { title: t(locale, 'd11.site.title'), active: 'knowledge', bodyHtml });
  app.get('/app/assistant/knowledge/site', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const address = String((req.query as { address?: unknown } | undefined)?.address ?? '').slice(0, 500);
    if (!deps.pageFactsReader) return reply.redirect('/app/assistant/knowledge?view=readings');
    const out = await discoverSite(deps.db, s.businessId, deps.storeFetcher ?? publicFetcher, address, await rereadCharge(deps.db, s.businessId));
    if (!out.ok) return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.knowledge'), active: 'knowledge',
      bodyHtml: await knowledgeBody(s, req, reply, locale, null, { siteError: out.reason, site: address }),
    }));
    return reply.type('text/html; charset=utf-8').send(sitePage(req, locale, renderSitePages(locale, out.view, takeFlash(req, reply))));
  });
  app.post('/app/knowledge/from-site/read', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    const address = String(b['address'] ?? '').slice(0, 500);
    const back = `/app/assistant/knowledge/site?address=${encodeURIComponent(address)}`;
    const urls = Object.keys(b).filter((k) => /^page:\d+$/.test(k)).slice(0, SITE_PAGES_AT_MOST).map((k) => String(b[k] ?? ''));
    if (urls.length === 0) return flashTo(reply, back, 'd11.site.flash.none');
    const out = await readSitePages(deps.db, s.businessId, personOf(s).name, {
      fetcher: deps.storeFetcher ?? publicFetcher, reader: deps.pageFactsReader,
      spent: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
    }, urls);
    if (out.stopped && out.read === 0) return flashTo(reply, back, `pageFacts.refused.${out.stopped}` as MessageKey);
    return out.failed > 0 ? flashTo(reply, back, 'd11.site.flash.failed', { n: out.read + out.already, failed: out.failed })
      : flashTo(reply, back, 'd11.site.flash.read', { n: out.read + out.already });
  });
  /**
   * Jury fix D11 — A DOCUMENT as knowledge: a Word document, a spreadsheet or a text file opened here (free), a PDF
   * transcribed first (paid, within the allowance, only where the provider reads PDFs). Its lines wait for her ticks.
   */
  app.post('/app/knowledge/from-file', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const refuse = async (why: DocumentRefusal | PageFactsRefusal) => reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.knowledge'), active: 'knowledge',
      bodyHtml: deps.pageFactsReader ? await knowledgeBody(s, req, reply, locale, null, { fileError: why })
        : `<p role="alert">${esc(t(locale, 'pageFacts.refused.not_configured'))}</p>`,
    }));
    if (!deps.pageFactsReader) return refuse('not_configured');
    let got: { bytes: Buffer; name: string } | null = null;
    try { const f = await req.file(); if (f) got = { bytes: await f.toBuffer(), name: f.filename || 'document' }; }
    catch (err) { return refuse((err as { code?: unknown } | null)?.code === 'FST_REQ_FILE_TOO_LARGE' ? 'too_large' : 'upload_failed'); }
    if (!got || got.bytes.length === 0) return refuse('upload_failed');
    const out = await readDocument(deps.db, s.businessId, personOf(s).name, {
      fetcher: deps.storeFetcher ?? publicFetcher, reader: deps.pageFactsReader,
      spent: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
      transcriber: deps.pageTranscriber, pdfReadable: deps.pdfReadable === true,
      transcribed: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
    }, got);
    if (out.ok) return out.again === 'waiting' ? flashTo(reply, `/app/assistant/knowledge/readings/${out.id}`, 'pageFacts.flash.again')
      : out.again === 'approved' ? flashTo(reply, `/app/assistant/knowledge/readings/${out.id}`, 'pageFacts.flash.readBefore')
      : reply.redirect(`/app/assistant/knowledge/readings/${out.id}`, 303);
    return refuse(out.reason);
  });
  app.get('/app/assistant/knowledge/readings/:id', authed('knowledge', async (s, req, locale, reply) => {
    const p = await loadProposal(deps.db, s.businessId, (req.params as { id: string }).id);
    if (!p) { reply.code(404); return missingPage(locale, t(locale, 'pageFacts.notFound'), { href: '/app/assistant/knowledge', label: t(locale, 'knowledge.back') }); }
    return renderProposal(p, locale, takeFlash(req, reply), Boolean(deps.pageFactsReader),knowledgeFrom(req,'/app/assistant/knowledge?view=readings'));
  }));
  /**
   * 0220 — READ THE PAGE AGAIN. The GET is the confirm step and spends nothing: what happens to this reading, what
   * the new one uses of today's allowance, that finding nothing still uses it. The POST makes the one paid reading.
   */
  const rereadPage = (req: FastifyRequest, locale: Locale, bodyHtml: string) => page(req, { title: t(locale, 'pageFacts.reread.title'), active: 'knowledge', bodyHtml });
  app.get('/app/assistant/knowledge/readings/:id/again', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const p = await loadProposal(deps.db, s.businessId, (req.params as { id: string }).id);
    if (!p) return reply.code(404).type('text/html; charset=utf-8').send(rereadPage(req, locale,
      missingPage(locale, t(locale, 'pageFacts.notFound'), { href: '/app/assistant/knowledge', label: t(locale, 'knowledge.back') })));
    // Nothing to read again: no reader here, text that was pasted, or a reading a newer one already replaced.
    if (!deps.pageFactsReader || p.replacedBy || isPasted(p.source)) return reply.redirect(`/app/assistant/knowledge/readings/${encodeURIComponent(p.id)}`);
    return reply.type('text/html; charset=utf-8').send(rereadPage(req, locale, renderReread(p, await rereadCharge(deps.db, s.businessId), locale,null,knowledgeFrom(req,'/app/assistant/knowledge?view=readings'))));
  });
  app.post('/app/knowledge/from-page/:id/again', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const out = await rereadPageFacts(deps.db, s.businessId, id, personOf(s).name, {
      fetcher: deps.storeFetcher ?? publicFetcher, reader: deps.pageFactsReader,
      spent: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
    });
    if (out.ok) return flashTo(reply, readingReturn(req,out.id), out.again ? 'pageFacts.flash.again' : 'pageFacts.flash.reread');
    const reason = out.reason;
    const p = reason === 'gone' ? null : await loadProposal(deps.db, s.businessId, id);
    if (!p || reason === 'gone') return reply.redirect(readingReturn(req,id));
    return reply.code(400).type('text/html; charset=utf-8').send(rereadPage(req, locale,
      renderReread(p, await rereadCharge(deps.db, s.businessId), locale, reason,knowledgeFrom(req,'/app/assistant/knowledge?view=readings'))));
  });
  app.post('/app/knowledge/from-page/:id/confirm', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const ticked = Object.keys(b).filter((k) => k.startsWith('line:') && b[k] !== undefined).map((k) => k.slice('line:'.length));
    const p = await loadProposal(deps.db, s.businessId, id);
    if (!p) return reply.redirect('/app/assistant/knowledge');
    const label = t(locale, 'pageFacts.label', { source: sourceLabel(locale, p.source) });
    const r = await confirmPageFacts(deps.db, s.businessId, id, personOf(s).name, ticked, label);
    if (r.kind === 'gone') return reply.redirect(readingReturn(req,id));
    if (r.kind === 'none_ticked') return flashTo(reply, readingReturn(req,id), 'pageFacts.flash.noneTicked');
    // 0220 — approving a reading of a page she had approved before replaced that reading's lines: said so.
    if (p.rereadOf) return flashTo(reply, knowledgeFrom(req,'/app/assistant/knowledge?view=readings'), 'pageFacts.flash.replaced');
    return flashTo(reply, knowledgeFrom(req,'/app/assistant/knowledge?view=readings'), 'pageFacts.flash.written', { n: r.n });
  });

  app.get('/app/assistant/knowledge/products/:id', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const d = await loadProductKnowledge(deps.db, s.businessId, id);
    if (!d) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.knowledge'), active: 'knowledge',
      bodyHtml: renderProductMissing(locale, { href: '/app/assistant/knowledge', label: t(locale, 'knowledge.back') }),
    }));
    const usage = await loadUsageFacts(deps.db, s.businessId, id);
    const flash = takeFlash(req, reply);
    const prefill = typeof (req.query as { teach?: string }).teach === 'string' ? (req.query as { teach: string }).teach : '';
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.knowledge'), active: 'knowledge',
      bodyHtml: renderProductKnowledge(d, locale, flash, { usage, prefill, now: new Date(),from:knowledgeFrom(req,'/app/assistant/knowledge?view=products') }),
    }));
  });

  // Teach/correct/archive/cert → redirect back to the product page (or the index
  // for business-level rows) with a localized flash. All owner-authenticated.
  // Phase 5 — Knowledge itself says what was done now, so a business-wide fact's notice lands there too.
  const kBack = (reply: FastifyReply, req: FastifyRequest, productId: string, code: KnowledgeFlash | 'invalid') =>
    flashTo(reply, knowledgeFrom(req,productId ? `/app/assistant/knowledge/products/${encodeURIComponent(productId)}` : '/app/assistant/knowledge?view=facts'), `knowledge.flash.${code}` as MessageKey);
  /**
   * S5 (Phase 5, item 17; 0199) — an answer a person gave, taught or set aside. The owner's alone: nothing a person
   * wrote to one buyer becomes what the assistant says to every buyer unless the owner says so. Teach writes a
   * business-wide taught answer in the words left in the form, and decides the question in the same transaction.
   */
  const givenBody = (req: FastifyRequest) => {
    const b = (req.body ?? {}) as { question?: unknown; label?: unknown; content?: unknown };
    const str = (v: unknown) => (typeof v === 'string' ? v : '');
    return { question: str(b.question), label: str(b.label), content: str(b.content) };
  };
  app.post('/app/knowledge/answers/teach', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'answers_given', '/app/assistant/knowledge#answers-given'); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/assistant/knowledge');
    const b = givenBody(req);
    const r = await withTenantTx(deps.db, bid.value, (tx) => teachSuggestion(tx, bid.value, { ...b, actor: personOf(s).id }));
    return flashTo(reply, '/app/assistant/knowledge#answers-given', `knowledge.given.flash.${r}` as MessageKey);
  });
  app.post('/app/knowledge/answers/dismiss', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'answers_given', '/app/assistant/knowledge#answers-given'); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/assistant/knowledge');
    const r = await withTenantTx(deps.db, bid.value, (tx) => dismissSuggestion(tx, bid.value, givenBody(req).question, personOf(s).id));
    return flashTo(reply, '/app/assistant/knowledge#answers-given', `knowledge.given.flash.${r}` as MessageKey);
  });
  const knowledgeRefusal=(req:FastifyRequest,reply:FastifyReply,action:'teach'|'correct')=>{
    const body=(req.body??{}) as Record<string,unknown>,from=assistantReturnHref(body['from'],'');
    if(!from)return null;
    const str=(key:string)=>typeof body[key]==='string'?body[key] as string:'';
    const b={productId:str('productId'),id:str('id'),kind:str('kind'),label:str('label'),content:str('content')},locale=localeOf(req);
    return reply.code(422).type('text/html; charset=utf-8').send(page(req,{title:t(locale,'nav.knowledge'),active:'knowledge',bodyHtml:renderKnowledgeRefusal(locale,action,b,from)}));
  };
  // 0230 — BEFORE IT GOES LIVE. A change to what the assistant knows is staged when the workspace has saved cases, the
  // day's allowance is not used and the write would succeed: the cases run against it (a job), and the owner keeps or
  // reverts on the check's page. Otherwise the route writes as it always did. Never staged: a change that would fail.
  const CHECKS = '/app/assistant/knowledge/checks';
  const checkFirst = async (s: OwnerSession, change: StagedChange, summary: string, words: readonly string[]): Promise<string | null> => {
    if (!deps.kickCaseCheck) return null;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return null;
    const by = personOf(s).id;
    const id = await withTenantTx(deps.db, bid.value, async (tx) => {
      if (!(await hasSavedCases(tx, bid.value))) return null;
      if (allowanceUsed(await allowanceOf(tx))) return null;
      if (!(await wouldApply(tx, bid.value, by, change))) return null;
      const { cases, touching } = await casesFor(tx, bid.value, words);
      if (cases.length === 0) return null;
      return startCheck(tx, bid.value, by, change.kind, change, summary, cases, touching);
    });
    if (id) await deps.kickCaseCheck(s.businessId, id);
    return id;
  };
  /** F26 — the product's own name, for a staged check's line when the form that moved the price did not draw it. */
  const productNameOf = async (s: OwnerSession, productId: string): Promise<string | null> => {
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !UUID.test(productId)) return null;
    return withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ name: string }>`
      select name from products where business_id = ${bid.value} and id = ${productId}::uuid`.execute(tx)).rows[0]?.name ?? null);
  };
  const productWordsOf = async (s: OwnerSession, productId: string): Promise<string[]> => {
    // Read before the route has checked the id: anything that is not one names no product (a cast would throw).
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !UUID.test(productId)) return [];
    return withTenantTx(deps.db, bid.value, async (tx) => {
      const r = (await sql<{ w: string | null }>`select name as w from products where business_id = ${bid.value} and id = ${productId}::uuid
        union all select name_zh from products where business_id = ${bid.value} and id = ${productId}::uuid
        union all select alias from product_aliases where product_id = ${productId}::uuid`.execute(tx)).rows;
      return touchWords(r.map((x) => x.w));
    });
  };
  app.get(CHECKS, authed('knowledge', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return missingPage(locale, t(locale, 'knowledge.empty'), { href: '/app/assistant', label: t(locale, 'nav.assistant') });
    return renderChecksPage(locale, await withTenantTx(deps.db, bid.value, (tx) => listChecks(tx, bid.value)), takeFlash(req, reply));
  }));
  app.get(`${CHECKS}/:id`, authed('knowledge', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId); const id = (req.params as { id: string }).id;
    if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(id)) return missingPage(locale, t(locale, 'knowledge.empty'), { href: CHECKS, label: t(locale, 'cases.title') });
    const got = await withTenantTx(deps.db, bid.value, async (tx) => { const c = await checkById(tx, bid.value, id); return c ? { c, texts: await caseTexts(tx, bid.value, c.refs) } : null; });
    if (!got) { reply.code(404); return missingPage(locale, t(locale, 'cases.flash.gone'), { href: CHECKS, label: t(locale, 'cases.title') }); }
    if (got.c.status === 'running') reply.header('refresh', '5');
    return renderCheckPage(locale, mayDo(personOf(s), 'capability_grant'), got.c, got.texts, takeFlash(req, reply));
  }));
  for (const decision of ['kept', 'reverted'] as const) {
    app.post(`${CHECKS}/:id/${decision === 'kept' ? 'keep' : 'revert'}`, async (req, reply) => {
      const s = await ownerOnly(req, reply, 'capability_grant', CHECKS); if (!s) return reply;
      const id = (req.params as { id: string }).id;
      const bid = parseBusinessId(s.businessId); if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(id)) return flashTo(reply, CHECKS, 'cases.flash.gone');
      class Refused extends Error { constructor(readonly why: string) { super(why); } }
      try {
        const out = await withTenantTx(deps.db, bid.value, async (tx) => {
          const d = await decideCheck(tx, bid.value, id, personOf(s).id, decision);
          if (d === 'not_done' || d === 'gone') return d;
          if (decision === 'kept') {
            const change = stagedChangeOf(d.kind, d.change);
            const applied = change ? await applyChange(tx, bid.value, personOf(s).id, change) : { ok: false as const, why: 'change' };
            if (!applied.ok) throw new Refused(applied.why);   // rolls the decision back with it
          }
          return 'done';
        });
        if (out === 'not_done') return flashTo(reply, `${CHECKS}/${id}`, 'cases.flash.notDone');
        if (out === 'gone') return flashTo(reply, CHECKS, 'cases.flash.gone');
        facts.evict(s.businessId);
        return flashTo(reply, `${CHECKS}/${id}`, decision === 'kept' ? 'cases.flash.kept' : 'cases.flash.reverted');
      } catch (e) {
        if (e instanceof Refused) return flashTo(reply, `${CHECKS}/${id}`, 'cases.flash.failed', { why: e.why });
        throw e;
      }
    });
  }

  // 0237 — order questions from Shopify: read by anyone signed in; connecting, the switch and disconnecting are the
  // owner's (`messaging_activation`: the switch lets the assistant tell a customer something new). The credential is
  // read from the request, checked with Shopify, sealed, and never drawn, logged or sent back.
  app.get(SHOPIFY_ORDERS_PAGE, authed('settings', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return missingPage(locale, t(locale, 'shopifyOrders.notConnected'), { href: '/app/settings/business', label: t(locale, 'settingsArea.business') });
    const [connection, lookups] = await withTenantTx(deps.db, bid.value, async (tx) =>
      [await liveShopifyConnection(tx, bid.value), await recentOrderLookups(tx, bid.value)] as const);
    return { title: t(locale, 'side.shopify'), bodyHtml: renderShopifyOrdersPage(locale, {
      owner: mayDo(personOf(s), 'messaging_activation'), connection, lookups, flash: takeFlash(req, reply),
    }) };
  }));
  app.post(`${SHOPIFY_ORDERS_PAGE}/connect`, { logLevel: 'warn' }, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', SHOPIFY_ORDERS_PAGE); if (!s) return reply;
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return flashTo(reply, SHOPIFY_ORDERS_PAGE, 'people.flash.failed');
    const again = (code: ShopifyConnectRefusal, address: string) => reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'side.shopify'), active: 'settings',
      bodyHtml: renderShopifyOrdersPage(locale, { owner: true, connection: null, lookups: [], flash: null, refused: { code, address } }),
    }));
    const f = readShopifyForm((req.body ?? {}) as Record<string, unknown>);
    if (!f.ok) return again(f.refusal === 'not_myshopify' ? 'not_myshopify' : f.refusal === 'spaces' ? 'spaces' : 'choose_one', f.address);
    if (!deps.credentialKey) return again('unavailable', f.shop);
    const grant = await readStoreGrant(f.shop, f.credential, deps.shopifyTransport ?? shopifyTransport);
    if (!grant.ok) return again(grant.refusal, f.shop);
    const ciphertext = sealShopifyCredential(f.credential, deps.credentialKey);
    await withTenantTx(deps.db, bid.value, (tx) => saveShopifyConnection(tx, bid.value, {
      shop: f.shop, way: f.credential.way, ciphertext, scopes: grant.scopes, version: grant.version, by: personOf(s).id,
    }));
    return flashTo(reply, SHOPIFY_ORDERS_PAGE, 'shopifyOrders.flash.connected');
  });
  app.post(`${SHOPIFY_ORDERS_PAGE}/switch`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', SHOPIFY_ORDERS_PAGE); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return flashTo(reply, SHOPIFY_ORDERS_PAGE, 'people.flash.failed');
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    const done = await withTenantTx(deps.db, bid.value, (tx) => setAnswerOrders(tx, bid.value, on, personOf(s).id));
    return flashTo(reply, `${SHOPIFY_ORDERS_PAGE}#switch`, !done ? 'shopifyOrders.flash.nothing' : on ? 'shopifyOrders.flash.on' : 'shopifyOrders.flash.off');
  });
  app.post(`${SHOPIFY_ORDERS_PAGE}/disconnect`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', SHOPIFY_ORDERS_PAGE); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return flashTo(reply, SHOPIFY_ORDERS_PAGE, 'people.flash.failed');
    const done = await withTenantTx(deps.db, bid.value, (tx) => disconnectShopify(tx, bid.value, personOf(s).id));
    return flashTo(reply, SHOPIFY_ORDERS_PAGE, done ? 'shopifyOrders.flash.disconnected' : 'shopifyOrders.flash.nothing');
  });

  // Jury fix D9 (AGENT-M8) — the topics that always come to the owner: one-step procedures whose step is the hand-off.
  app.get(TOPICS_PATH, authed('knowledge', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return missingPage(locale, t(locale, 'knowledge.empty'), { href: '/app/assistant', label: t(locale, 'nav.assistant') });
    const rows = await withTenantTx(deps.db, bid.value, (tx) => listProcedures(tx, bid.value));
    return { title: t(locale, 'd9.topics.title'), bodyHtml: renderTopicsPage(locale, await mayNow(s, 'teach_rules'), rows.filter(isTopic), takeFlash(req, reply)) };
  }));
  app.post(TOPICS_PATH, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'teach_rules', TOPICS_PATH); if (!s) return reply;
    const title = String((req.body as { title?: unknown } | undefined)?.title ?? '');
    const v = validateProcedure({ title, steps: TOPIC_STEP });
    if (!v.ok) return flashTo(reply, `${TOPICS_PATH}#new-topic`, `procedures.flash.refused.${v.problem}` as MessageKey, { step: v.step ?? 0 });
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return flashTo(reply, TOPICS_PATH, 'people.flash.failed');
    const staged = await checkFirst(s, { kind: 'procedure', title, steps: TOPIC_STEP }, v.value.title, touchWords([v.value.title]));
    if (staged) return flashTo(reply, `${CHECKS}/${staged}`, 'cases.flash.started', { n: 0 });
    await withTenantTx(deps.db, bid.value, (tx) => addProcedure(tx, bid.value, personOf(s).id, v.value));
    return flashTo(reply, TOPICS_PATH, 'd9.topics.flash.added');
  });
  app.post(`${TOPICS_PATH}/:id/remove`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'teach_rules', TOPICS_PATH); if (!s) return reply;
    const id = (req.params as { id: string }).id;
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(id)) return flashTo(reply, TOPICS_PATH, 'people.flash.failed');
    const done = await withTenantTx(deps.db, bid.value, (tx) => archiveProcedure(tx, bid.value, personOf(s).id, id));
    return flashTo(reply, TOPICS_PATH, done ? 'd9.topics.flash.removed' : 'people.flash.failed');
  });

  // 0229 — the owner's procedures: read by anyone signed in, written by the owner (it directs what the assistant does).
  const PROCEDURES = '/app/assistant/knowledge/procedures';
  app.get(PROCEDURES, authed('knowledge', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return missingPage(locale, t(locale, 'knowledge.empty'), { href: '/app/assistant', label: t(locale, 'nav.assistant') });
    const rows = await withTenantTx(deps.db, bid.value, (tx) => listProcedures(tx, bid.value));
    // Jury fix D9 — a topic that comes to the owner is a procedure too, listed on its own page.
    // Jury fix B9 — "Start from an example" fills the form; nothing is saved until the owner saves it.
    const example = exampleOf((req.query as { example?: unknown } | undefined)?.example);
    return renderProceduresPage(locale, await mayNow(s, 'teach_rules'), rows.filter((p) => !isTopic(p)), takeFlash(req, reply), example);
  }));
  app.post(PROCEDURES, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'teach_rules', PROCEDURES); if (!s) return reply;
    const f = (req.body ?? {}) as Record<string, unknown>;
    const v = validateProcedure({ title: String(f['title'] ?? ''), steps: String(f['steps'] ?? '') });
    if (!v.ok) return flashTo(reply, `${PROCEDURES}#new-procedure`, `procedures.flash.refused.${v.problem}` as MessageKey, { step: v.step ?? 0 });
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return flashTo(reply, PROCEDURES, 'people.flash.failed');
    const staged = await checkFirst(s, { kind: 'procedure', title: String(f['title'] ?? ''), steps: String(f['steps'] ?? '') }, v.value.title, touchWords([v.value.title]));
    if (staged) return flashTo(reply, `${CHECKS}/${staged}`, 'cases.flash.started', { n: 0 });
    await withTenantTx(deps.db, bid.value, (tx) => addProcedure(tx, bid.value, personOf(s).id, v.value));
    return flashTo(reply, PROCEDURES, 'procedures.flash.added');
  });
  app.post(`${PROCEDURES}/:id/archive`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'teach_rules', PROCEDURES); if (!s) return reply;
    const id = (req.params as { id: string }).id;
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(id)) return flashTo(reply, PROCEDURES, 'people.flash.failed');
    const done = await withTenantTx(deps.db, bid.value, (tx) => archiveProcedure(tx, bid.value, personOf(s).id, id));
    return flashTo(reply, PROCEDURES, done ? 'procedures.flash.archived' : 'people.flash.failed');
  });

  app.post('/app/knowledge/teach', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as { productId?: string; kind?: string; label?: string; content?: string };
    const productId = b.productId ? String(b.productId) : null;
    // 0230 — before it goes live: the saved cases that touch it run first, when there are any.
    const staged = await checkFirst(s, { kind: 'knowledge', productId, knowledgeKind: String(b.kind ?? ''), label: String(b.label ?? ''), content: String(b.content ?? '') },
      String(b.label ?? '').trim().slice(0, 200), touchWords([b.label, b.content, ...(productId ? await productWordsOf(s, productId) : [])]));
    if (staged) return flashTo(reply, `${CHECKS}/${staged}`, 'cases.flash.started', { n: 0 });
    const r = await teachKnowledge(deps.db, s.businessId, { productId, kind: String(b.kind ?? ''), label: String(b.label ?? ''), content: String(b.content ?? '') });
    if(r.code==='invalid'){const response=knowledgeRefusal(req,reply,'teach');if(response)return response;}
    return kBack(reply, req, productId ?? '', r.code);
  });
  app.post('/app/knowledge/correct', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as { id?: string; content?: string; productId?: string };
    const r = await correctKnowledge(deps.db, s.businessId, String(b.id ?? ''), String(b.content ?? ''));
    if(r.code==='invalid'){const response=knowledgeRefusal(req,reply,'correct');if(response)return response;}
    return kBack(reply, req, String(b.productId ?? ''), r.code);
  });
  app.post('/app/knowledge/archive', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as { id?: string; productId?: string };
    const id = String(b.id ?? '');
    const r = await archiveKnowledge(deps.db, s.businessId, id);
    const productId = String(b.productId ?? '');
    // Phase 5 — archived at once; the notice carries the way back, on the product's page or on Knowledge.
    return UUID.test(id)
      ? flashTo(reply, knowledgeFrom(req,productId ? `/app/assistant/knowledge/products/${encodeURIComponent(productId)}` : '/app/assistant/knowledge?view=facts'),
          `knowledge.flash.${r.code}` as MessageKey, undefined, `/app/knowledge/${id}/restore${encodeURIComponent(knowledgeFrom(req)).length<=1800?'?from='+encodeURIComponent(knowledgeFrom(req)):''}`)
      : kBack(reply, req, productId, r.code);
  });
  app.post('/app/knowledge/:id/restore', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const r = UUID.test(id) ? await restoreKnowledge(deps.db, s.businessId, id) : { code: 'invalid' as const, productId: null };
    return flashTo(reply,assistantReturnHref((req.query as {from?:unknown}).from,r.productId?`/app/assistant/knowledge/products/${encodeURIComponent(r.productId)}`:'/app/assistant/knowledge?view=facts'),r.code==='restored'?'knowledge.flash.restored':'knowledge.flash.notRestored');
  });
  // The warmth run, phase 9 (w4-products-knowledge-02) — the certifications are
  // switched in one place, My business › What you promise customers: the notice lands there.
  app.post('/app/knowledge/cert', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as { productId?: string; key?: string; allowed?: string };
    const r = await setCertification(deps.db, s.businessId, String(b.key ?? ''), b.allowed === '1');
    return flashTo(reply, `${BUSINESS_SCREEN_PATH.promises}#certs`, `knowledge.flash.${r.code}` as MessageKey);
  });

  // ── Practice (M12.2; per workspace since P3, docs/PRACTICE.md) ─────────────
  // Each workspace practises on its OWN copy (0086), through the real queue,
  // worker, approval path and send gate; the copy's adapter has no network.
  {
    /**
     * P5 — every workspace practises, on its own copy: its turns are charged to
     * it and capped (`practiceRefusal`). T1's pilot-only gate is gone; the
     * copy is what keeps one workspace's practice from another's.
     */
    const liveOf = (s: OwnerSession) => parseBusinessId(s.businessId);

    app.get('/app/sandbox',movedPage('/app/assistant/practice'));
    app.get('/app/assistant/practice', async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const locale = localeOf(req);
      const q = req.query as { ask?: string; before?: unknown };
      const flash = takeFlash(req, reply);
      // K6 — "ask {name} about three of these": the questions about a list just added.
      const from = typeof (req.query as { from?: unknown }).from === 'string' ? (req.query as { from: string }).from : null;
      const asked = from ? askAboutThree(locale, await importedProducts(deps.db, s.businessId, from)) : [];
      const prefill = typeof q.ask === 'string' ? q.ask : asked[0] ?? '';
      // Jury fix D12 (AGENT-5) — the 41 golden situations are CI's (`npm run trust`): not run or shown for an owner.
      const live = liveOf(s);
      const copy = live.ok ? await practiceCopyOf(deps.db, live.value) : null;
      // CC-26 — the mark is read BEFORE the page, so a reply that lands in between is news once more, never lost.
      const pcid = copy && live.ok ? await withTenantTx(deps.db, copy, (tx) => activePracticeConversation(tx, copy)) : null;
      const mark = copy && pcid ? await conversationMark(deps.db, copy, pcid, 'both') : null;
      // Phase 5 — the assistant at work on the customer's newest line: said in place, drawn in when it lands.
      const working = copy && pcid ? await assistantWorking(deps.db, copy, pcid) : false;
      // CC-25 — `before` pages the practice transcript back, as on a conversation.
      const now = new Date();
      const view = await loadPracticeView(deps.db, copy, q.before, now);
      const settings = live.ok ? await practiceSettings(deps.db, live.value, copy) : null;
      // P4 — the checklist: what the copy shows was seen, written on the workspace; the totals settled.
      // B16 — the one reader every readiness count reads (`loadReadiness`).
      // 0237 — Practice never asks Shopify: where the workspace has a store connected, the page says so.
      const shopifyHere = live.ok ? (await withTenantTx(deps.db, live.value, (tx) => liveShopifyConnection(tx, live.value))) !== null : false;
      const checklist = live.ok ? {
        totals: await settleTotals(deps.db, live.value, copy),
        ...await loadReadiness(deps.db, live.value),
        currency: await workspaceCurrency(deps.db, live.value),
      } : null;
      // Jury fix D12 — "Try this": five of the checklist's items, each a button, and the tries left today.
      // Jury fix B5 — and the cases for this kind of business, each ticked once the copy was asked it.
      const pack = live.ok && copy ? await (async () => {
        const of = await practicePackOf(deps.db, live.value);
        const cases = packFor(of.category, of.kind);
        if (cases.length === 0) return [];
        const product = await practiceProductName(deps.db, live.value);
        const lines = cases.map((c) => ({ c, says: packSays(locale, c, product) }));
        const asked = await askedOnCopy(deps.db, copy, lines.map((l) => l.says));
        return lines.map(({ c, says }) => ({ c, asked: asked.has(says) }));
      })() : [];
      const tryThis = checklist && live.ok ? { items: checklist.items, seen: checklist.seen, limit: PRACTICE_DAILY_LIMIT,
        left: Math.max(0, PRACTICE_DAILY_LIMIT - await practiceLinesToday(deps.db, live.value)), pack } : null;
      return reply.type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'nav.sandbox'), active: 'sandbox',
        // Phase 9 (V1-286) — the conversation first; the safety checks folded under it.
        // Phase 7 — a row of the assistant's menu: its way back leads (the transcript's own "earlier" link is not one).
        bodyHtml: `<div class="assistant-practice"><h1 class="page">${esc(t(locale, 'nav.sandbox'))}</h1>`
          + (shopifyHere ? `<p class="caption" id="shopify-practice">${esc(t(locale, 'shopifyOrders.practice'))}</p>` : '')
          + (from ? renderAskedQuestions(locale, from, asked) : '')
          + (deps.enqueueInbound
            ? renderSandbox(view, locale, { flash, prefill, now, working, ...(tryThis ? { tryThis } : {}), ...(settings ? { settings } : {}), ...(checklist ? { checklist } : {}) })
            : `<div class="block"><p class="muted">${esc(t(locale, 'practice.live.unavailable'))}</p></div>`+(checklist?renderPracticeChecklist(checklist,locale):''))
          + (live.ok?renderReady(await loadReady(deps.db,live.value),locale,{embedded:true}):'')
          + '</div>',
        ...(mark ? { live: liveRegion(locale, practiceWatch(mark, working && view.ownership === 'AI')) } : {}),
      }));
    });

    /**
     * P3 — HAS THE ASSISTANT ANSWERED? The practice conversation's mark,
     * both sides counted, on the session's own copy. Signed out, 401; no
     * practice yet (or not this workspace's to ask), 404.
     */
    app.get('/app/live/practice', { logLevel: 'warn' }, async (req, reply) => {
      const s = sessionOf(req);
      const live = s ? liveOf(s) : null;
      if (!s || !live || !live.ok) {
        return String(req.headers['accept'] ?? '').includes('application/json')
          ? reply.code(401).header('cache-control', 'no-store').send({ news: false })
          : reply.redirect('/login');
      }
      const copy = await practiceCopyOf(deps.db, live.value);
      const cid = copy ? await withTenantTx(deps.db, copy, (tx) => activePracticeConversation(tx, copy)) : null;
      if (!copy || !cid) return reply.code(404).header('cache-control', 'no-store').send({ news: false });
      const answer = await liveAnswer(deps.db, copy, 'practice', (req.query as { since?: unknown } | undefined)?.since, cid);
      return reply.code(answer.status).header('cache-control', 'no-store').send(answer.said);
    });

    // CC-25 — every practice action returns through `practiceUrl`: onto its
    // notice under the newest line, the reply to approve under it.
    const say = async (s: OwnerSession, text: string, expected: Decimal | null = null) => {
      const live = liveOf(s);
      if (!live.ok || !deps.enqueueInbound) return 'empty' as const;
      return sayInPractice({ db: deps.db, enqueue: deps.enqueueInbound }, live.value, text, expected);
    };
    /** Where a practice message lands: its notice — sent, or why Practice would not take it. */
    const said = (reply: FastifyReply, outcome: Awaited<ReturnType<typeof say>>) =>
      outcome === 'empty' ? reply.redirect(practiceUrl())
        : outcome === 'daily_limit' ? flashTo(reply, practiceUrl(), 'practice.flash.daily_limit', { limit: PRACTICE_DAILY_LIMIT })
        : flashTo(reply, practiceUrl(), outcome === 'sent' ? 'practice.sent' : 'practice.flash.switched_off');
    app.post('/app/sandbox/message', async (req, reply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const b = (req.body ?? {}) as { text?: string; expected?: string };
      return said(reply, await say(s0, String(b.text ?? ''), parseTotal(b.expected)));
    });

    // 0224 (Block 1 #11) — a photo or a voice note, as a customer would send one. Multipart: the file and a caption.
    app.post('/app/sandbox/media', async (req, reply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const live = liveOf(s0);
      if (!live.ok || !deps.enqueueInbound) return said(reply, 'empty');
      let bytes: Buffer | null = null; let mediaType = ''; let caption = '';
      try {
        for await (const part of req.parts({ limits: { files: 1, parts: 4 } })) {
          if (part.type === 'field' && part.fieldname === 'caption' && typeof part.value === 'string') caption = part.value.slice(0, 500);
          if (part.type === 'file' && part.fieldname === 'media') { bytes = await part.toBuffer(); mediaType = part.mimetype; }
        }
      } catch {
        return flashTo(reply, practiceUrl(), 'practice.flash.media_refused');
      }
      const kind = practiceMediaKind(mediaType);
      if (!bytes || bytes.length === 0 || !kind) return flashTo(reply, practiceUrl(), 'practice.flash.media_refused');
      const outcome = await sayMediaInPractice({ db: deps.db, enqueue: deps.enqueueInbound }, live.value, { kind, mediaType, bytes, caption: caption || null });
      if (outcome === 'sent') return flashTo(reply, practiceUrl(), 'practice.flash.media_sent', { name: assistantName(localeOf(req)) });
      return said(reply, outcome);
    });

    /**
     * Jury fix D12 — "TRY THIS": the customer's words for one checklist item, naming the seller's own product, sent
     * as any practice line is (the day's fifty, the allowance). The item must be one this workspace is offered.
     */
    app.post('/app/sandbox/try', async (req, reply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const live = liveOf(s0);
      if (!live.ok) return said(reply, 'empty');
      const item = String(((req.body ?? {}) as { item?: unknown }).item ?? '');
      // B5 — a case for this kind of business: only one this workspace is offered.
      if (item.startsWith('pack.')) {
        const c = item.slice(5);
        const of = await practicePackOf(deps.db, live.value);
        const offeredCases = packFor(of.category, of.kind);
        if (!isPackCase(c) || !offeredCases.includes(c)) return said(reply, 'empty');
        return said(reply, await say(s0, packSays(localeOf(req), c, await practiceProductName(deps.db, live.value))));
      }
      const offered = tryItemsFor((await loadReadiness(deps.db, live.value)).items);
      const chosen = offered.find((i) => i === item);
      if (!chosen) return said(reply, 'empty');
      return said(reply, await say(s0, trySays(localeOf(req), chosen, await practiceProductName(deps.db, live.value))));
    });

    // A situation from the golden set: its customer's words, answered live. Jury fix D12 — no longer offered on the
    // page; kept for the pilot's own runbook and its tests.
    app.post('/app/sandbox/scenario', async (req, reply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const b = (req.body ?? {}) as { scenarioId?: string };
      const scenario = SCENARIOS.find((x) => x.id === String(b.scenarioId ?? ''));
      return said(reply, scenario ? await say(s0, scenario.buyer.text) : 'empty');
    });

    /** The copy, brought in line: an approval or a take-over acts under today's rules too. */
    const copyFor = async (s: OwnerSession) => {
      const live = liveOf(s);
      return live.ok ? refreshPractice(deps.db, live.value) : null;
    };

    // Approval: the ONE approval service, on the copy; the reply goes through
    // the real outbound worker to the practice adapter.
    app.post('/app/sandbox/act', async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const b = (req.body ?? {}) as { draftId?: string; command?: string; edit?: string };
      const copy = await copyFor(s);
      if (copy && b.draftId) {
        // P4 — the card's one Send posts what is in the box, as on a conversation:
        // the draft's own words go as the draft (发送), anything else as an edit (改).
        if (b.command === 'send') {
          const text = (b.edit ?? '').trim();
          if (!text) return flashTo(reply, practiceUrl(), 'inbox.flash.empty');
          const drafted = UUID.test(b.draftId) ? await withTenantTx(deps.db, copy, (tx) => draftTextOf(tx, copy, b.draftId!)) : null;
          b.command = drafted !== null && sameWords(drafted, text) ? '发送' : '改';
          b.edit = text;
        }
        const rawReply = b.command === '改' ? `改：${b.edit ?? ''}` : (b.command ?? '');
        await applyOwnerCommand(
          { db: deps.db, now: () => new Date(), kickOutbound: deps.kickOutbound },
          { businessId: copy, draftId: b.draftId, rawReply, decidedBy: personOf(s).id },
        );
      }
      return reply.redirect(practiceUrl());
    });

    // P4 — Practice's two switches, on the copy alone: "as if sending alone"
    // (0090) and Practice's own Stop. Each lands on its notice.
    const practiceSwitch = (what: 'alone' | 'stopped') => async (req: FastifyRequest, reply: FastifyReply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const live = liveOf(s0);
      const on = (req.body as { on?: unknown } | undefined)?.on === '1';
      if (live.ok) await setPractice(deps.db, live.value, what, on);
      return flashTo(reply, practiceUrl(), what === 'alone'
        ? (on ? 'practice.flash.alone' : 'practice.flash.levels')
        : (on ? 'practice.flash.stopped' : 'practice.flash.started'));
    };
    // P4 — an order in Practice: the owner's tap, through the ONE order service,
    // on the copy; the confirmation leaves through the practice adapter.
    const practiceOrder = (confirm: boolean) => async (req: FastifyRequest, reply: FastifyReply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const proposalId = String((req.body as { proposalId?: string } | undefined)?.proposalId ?? '');
      const copy = await copyFor(s0);
      const cid = copy ? await withTenantTx(deps.db, copy, (tx) => activePracticeConversation(tx, copy)) : null;
      if (!copy || !cid || !proposalId) return reply.redirect(practiceUrl());
      const input = { businessId: copy, conversationId: cid, proposalId, decidedBy: personOf(s0).id };
      const r = confirm
        ? await confirmOrderProposal({ db: deps.db, now: () => new Date(), kickOutbound: deps.kickOutbound }, input)
        : await stepIntoOrder({ db: deps.db, now: () => new Date() }, input);
      const open = r.outcome === 'order_open' && 'orderReference' in r ? r.orderReference : undefined;
      return typeof open === 'string'
        ? flashTo(reply, practiceUrl(), 'order.flash.order_open', { number: open })
        : flashTo(reply, practiceUrl(), `order.flash.${r.outcome}` as MessageKey);
    };
    app.post('/app/sandbox/order/confirm', practiceOrder(true));
    app.post('/app/sandbox/order/step-in', practiceOrder(false));
    app.post('/app/sandbox/alone', practiceSwitch('alone'));
    app.post('/app/sandbox/stop', practiceSwitch('stopped'));

    // P6 — Start over ERASES the practice conversations (0089); the emptied
    // practice lands on its notice, under the empty transcript.
    app.post('/app/sandbox/reset', async (req, reply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const live = liveOf(s0);
      if (live.ok) {
        // What was seen stays seen: written on the workspace before the transcript goes.
        const copy = await practiceCopyOf(deps.db, live.value);
        await settleTotals(deps.db, live.value, copy);
        await observeChecklist(deps.db, live.value, copy);
        await startPracticeOver(deps.db, live.value);
      }
      return flashTo(reply, practiceUrl(), 'sandbox.reset.done');
    });

    // ── M16.3 the human-control rehearsal ───────────────────────────────────
    // The SAME lifecycle as the inbox: takeOver / ownerReply / resumeAi on the
    // copy. The owner's reply goes through the one send path and the real
    // outbound worker, to the practice adapter.
    const sbxAction = (path: string, run: (bid: import('../../core/types/ids.js').BusinessId, cid: string, req: FastifyRequest, actor: string) => Promise<{ outcome: string }>) =>
      app.post(path, async (req, reply) => {
        const s = sessionOf(req);
        if (!s) return reply.redirect('/login');
          const copy = await copyFor(s);
        const cid = copy ? await withTenantTx(deps.db, copy, (tx) => activePracticeConversation(tx, copy)) : null;
        if (!copy || !cid) return reply.redirect(practiceUrl());
        const r = await run(copy, cid, req, personOf(s).id);
        return flashTo(reply, practiceUrl(), `takeover.flash.${r.outcome}` as MessageKey);
      });
    sbxAction('/app/sandbox/takeover', (bid, cid, _req, actor) =>
      takeOver({ db: deps.db, now: () => new Date() }, { businessId: bid, conversationId: cid, actor }));
    sbxAction('/app/sandbox/reply', (bid, cid, req, actor) =>
      ownerReply(
        { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}) },
        { businessId: bid, conversationId: cid, text: String((req.body as { text?: string } | undefined)?.text ?? ''), actor },
      ));
    sbxAction('/app/sandbox/resume', (bid, cid, _req, actor) =>
      resumeAi({ db: deps.db, now: () => new Date() }, { businessId: bid, conversationId: cid, actor }));
  }
  registerPaymentRoutes(app,{
    db:deps.db,provider:deps.stripeConnect,publicBaseUrl:deps.publicBaseUrl,
    owner:async(req,reply)=>{
      const s=sessionOf(req);if(!s){await reply.redirect('/login');return null;}
      if(!booksMay(personOf(s),'post')){await flashTo(reply,'/app',req.method==='GET'||req.method==='HEAD'?'staff.pageIsOwners':'staff.notAllowed');return null;}
      const businessId=bidOf(s);if(!businessId){await reply.callNotFound();return null;}
      return {businessId,actor:personOf(s).id,session:parseCookies(req.headers.cookie)[COOKIE]??''};
    },locale:localeOf,flash:takeFlash,
    page:(req,bodyHtml)=>page(req,{title:t(localeOf(req),'paymentLinks.title'),active:'settings',bodyHtml}),
    redirect:(reply,key,params)=>flashTo(reply,'/app/payments/stripe',key,params),
    window:ownerSendWindow,kickDrive:deps.kickDrive??(async()=>{}),kick:deps.kickStripePayments,
  });

}
