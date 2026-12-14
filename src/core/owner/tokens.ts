/**
 * M2 — Design tokens.
 *
 * Today's owner surface is chat text, so today's tokens are TEXT tokens:
 * borders, markers, indents, line budgets, ordering rules. The visual tokens
 * (type scale, colors, spacing, radii, motion) are defined HERE as data, and
 * `cssVariables()` renders them into the shell, so the surface inherits the
 * system instead of redesigning it.
 *
 * Rule: no renderer draws a border, picks a marker, or decides a budget
 * on its own. Everything visual comes from this file.
 */

/** ── Text tokens (the live surface) ────────────────────────────────────── */


/** Semantic markers — the "colors" of a text UI. One meaning each. */
export const MARK = {
  ok: '✓',          // a check that passed
  warn: '⚠️',       // needs the owner's judgment
  star: '⭐',        // the day's highlight
  person: '👤',      // buyer context header
  translation: '〔翻译〕',   // buyer's words, in Chinese
  meaning: '〔意思是〕',     // our draft's meaning, in Chinese
  meaningShort: '〔意思〕',  // thread view — tighter lines
} as const;

/** Line budgets (thumb-perfect, enforced by tests). */
export const BUDGET = {
  cardLines: 24,        // approval card incl. quote box
  digestLines: 16,
  pushColumns: 60,      // single line
  lineColumns: 48,      // any authored line, CJK = 2 columns
  conversationTail: 8,  // messages shown before "earlier omitted"
} as const;


/** ── Design tokens (the web surface renders FROM these) ────────────────── */

/**
 * Formerly `PWA_TOKENS`, which was the reason nobody noticed the problem: there
 * is no PWA and there never was, so a name promising a future artifact let the
 * ONE surface that actually ships — the server-rendered command centre — drift
 * away from the system for months. `design-system.test.ts` asserted
 * `sizePx.base >= 16` and passed while the product rendered 15px, because the
 * test read the object rather than the page.
 *
 * These are emitted as CSS custom properties by `cssVariables()` and consumed
 * as `var(--…)` by the shell. Nothing downstream may write a literal colour or
 * size: a value that describes the system must be DERIVED from this file, never
 * transcribed into another one.
 */
export const DESIGN_TOKENS = {
  /**
   * Type scale — V1, decided by Symow 2026-09-24 (docs/history/DESIGN-V1-BRIEF.md §8):
   * base 17 kept for 45+ eyes; the scale is 13/15/17/20/26/34, and the
   * line-height is PER SCRIPT — the one value for three scripts was the rule
   * V1 dropped. `hero` (34) is new and has no use yet; `micro` (12), `note`
   * (14) and `numeral` (22) retired, their uses remapped to a neighbour.
   */
  font: {
    /**
     * ONE ORDER PER LANGUAGE (the design pass, 2026-09-29). The order decides
     * which font draws the characters scripts share — Latin letters, digits,
     * punctuation, quotation marks. The old single stack began with
     * `-apple-system`, which Chrome does not recognise, so it fell to
     * "PingFang SC" and English was drawn by the Chinese font. Now each
     * language leads with its own Noto face (served by the product itself,
     * `src/api/web/type.ts`); a Chinese page leads with the Chinese face so
     * "，。" are drawn full-width by it. `type.test.ts` checks the first family.
     *
     * THE TYPE PASS (2026-10-04) — and every order names all three scripts, so
     * no word falls to the device: the switch's العربية on a Chinese page was
     * Geeza Pro, a customer's 陈莉 on an Arabic page PingFang.
     */
    //
    // THE FONT REWORK (rule 184, the owner's pick 2026-12-14: "A: Inter + Newsreader"): Inter leads Latin, Vazirmatn
    // leads Arabic, Noto Sans SC still leads Chinese. The Noto faces stay after them for any character they lack.
    family: {
      en: `"Inter", "Noto Sans", "Noto Sans SC", "Vazirmatn", "Noto Sans Arabic", system-ui, sans-serif`,
      zh: `"Noto Sans SC", "Inter", "Noto Sans", "Vazirmatn", "Noto Sans Arabic", system-ui, sans-serif`,
      ar: `"Vazirmatn", "Inter", "Noto Sans Arabic", "Noto Sans", "Noto Sans SC", system-ui, sans-serif`,
    },
    /**
     * The serif voice. Anything a PERSON says is set in this — the assistant's
     * drafts, a customer's quoted words. Sans is what the PRODUCT says: labels,
     * nav, counts, buttons. The distinction is the point; do not use it for
     * emphasis. Arabic speech is Naskh, the hand running text is read in.
     */
    voice: {
      en: `"Noto Serif", "Noto Serif SC", "Noto Naskh Arabic", Georgia, serif`,
      zh: `"Noto Serif SC", "Noto Serif", "Noto Naskh Arabic", serif`,
      ar: `"Noto Naskh Arabic", "Noto Serif", "Noto Serif SC", serif`,
    },
    /**
     * Rule 166 (the owner's mockups, 2026-12-11) — Today's display serif: its title, headings and big figures, never
     * a sentence. Newsreader draws Latin and figures only; a Chinese or Arabic word falls to the sans after it.
     */
    display: {
      en: `"Face Serif", "Inter", "Noto Sans", "Noto Sans SC", "Vazirmatn", "Noto Sans Arabic", Georgia, serif`,
      zh: `"Face Serif", "Noto Sans SC", "Inter", "Noto Sans", "Vazirmatn", "Noto Sans Arabic", serif`,
      ar: `"Face Serif", "Vazirmatn", "Inter", "Noto Sans Arabic", "Noto Sans", "Noto Sans SC", serif`,
    },
    /**
     * Rule 185 (the owner, 2026-12-14: "Device's own emoji"): the one stack an emoji at a spot is drawn in, the
     * reader's own colour emoji (Apple's, Microsoft's, Google's); nothing is served for it.
     */
    emoji: `"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`,
    /**
     * THE TYPE PASS (2026-10-04) — the six sizes stay; what changed is which
     * role wears which, so the hierarchy reads at a glance (it was flat: the
     * page title 20 px, 1.18× the body, and Today's 26 px heading above it):
     *
     *   page title        hero 34, bold, tight, tracked in (display 26 on a phone)
     *   a page's headline display 26 (Today's "handled" line, a customer's name on the card)
     *   section heading   title 20, semibold, tight
     *   a row's name      small 15, medium; a person's name semibold
     *   body              small 15 / base 17, regular
     *   caption, time     caption 13, regular, in the secondary ink
     *   a large figure    display 26, light (Today's three, the card's two)
     */
    // THE UI CORRECTION (2026-11-13, audit F01): a page title is `display` (26), semibold, on every route; the three
    // overview sizes came down with it (they were 44 / 36 / 40, a serif display that competed with the work).
    // THE CONTROLS PASS (2026-11-25, the Intercom comparison): the workspace scale — a 15 px body (the owner's choice,
    // 2026-11-25, to match Intercom; it replaces the earlier 16 px floor), a field's own words stay 16 px under a finger
    // (below 16 a phone's browser zooms the page on a field — controlsStyle.ts), 14 px lists and labels, a
    // 24 px page title over a 20 px section. 17 px read as a document, not a place to work: a screen held half the rows Intercom's does.
    // RULE 184's polish (the owner, 2026-12-14, "Inter + a type polish pass"): headings step apart so the order reads
    // at a glance — a 28 px page title over a 22 px section, 32 px for the largest; Inter's display cut draws them.
    // Running text steps up one (the owner's pick of "Polish + one size up", replacing 2026-11-25's 15 px body):
    // a 16 px body and 15 px lists and labels, the size a field's own words already were.
    sizePx: { caption: 13, small: 15, base: 16, field: 16, title: 22, display: 28, hero: 32, overviewTitle: 24, overviewPhone: 22, overviewMoney: 28, faceHead: 26, faceFigure: 40, faceTitle: 44 },
    /**
     * Set from `html[lang]`; the shell writes the locale there on every page.
     * The type pass opened Latin up from 1.5 to 1.6 — the measure many of the
     * product's reading blocks already set for themselves. Chinese (1.7) and
     * Arabic (1.75) were already that open; a step more pushed the owner's
     * decided row heights (64 px with a line under the name) to 65 and 66.
     */
    lineHeight: { en: 1.5, zh: 1.7, ar: 1.75, es: 1.5, fr: 1.5 },
    /**
     * Headings (20 px and up) close up: a 26 px line in a 39 px box read as
     * loose. Arabic keeps room for its ascenders and marks when a heading wraps.
     */
    lineHeightTight: { en: 1.2, zh: 1.35, ar: 1.45, es: 1.2, fr: 1.2 },
    /**
     * Letter-spacing for headings: Latin tracks in at large sizes; Chinese and
     * Arabic never take tracking (it would open gaps inside Arabic's joined
     * letters and between Chinese characters).
     */
    trackingTight: { en: '-0.02em', zh: '0', ar: '0', es: '-0.02em', fr: '-0.02em' },
    /**
     * RULE 184's polish (the owner, 2026-12-14, "Inter + a type polish pass"): Inter's running text closes up a hair,
     * as its own metrics advise at 15 to 16 px. Chinese and Arabic again take none.
     */
    trackingBody: { en: '-0.006em', zh: '0', ar: '0', es: '-0.006em', fr: '-0.006em' },
    /**
     * THE WEIGHTS (the type pass) — five, all real: the Sans faces are variable
     * files that draw 300 to 700 (`assets/fonts`, `tools/fonts.mjs`). Before,
     * only 400 and 600 existed, so every 700 drew 600 and every 500 drew 400.
     *
     *   light 300     a large, quiet figure or sentence, 20 px and up only
     *   regular 400   reading text, captions
     *   medium 500    a row's name, a group's label, a quiet button, the rail
     *   semibold 600  a section heading, a person's name, the primary act, a state
     *   bold 700      a page title, the brand
     *
     * The voice (Serif) is 400 only, as before.
     */
    weight: { light: 300, regular: 400, medium: 500, semibold: 600, bold: 700 },
    /**
     * Nothing below 400 at 15 px and under, in any script — decision 1 said it
     * of Chinese, and 45+ eyes read the other four the same way. Light is for
     * 20 px and up. `type.test.ts` holds both against the stylesheet.
     */
    weightFloor: { min: 400, cjkAtOrBelowPx: 15, lightFromPx: 20 },
  },
  /**
   * THE UI CORRECTION (the owner's direction, 2026-11-13; audit F02). It supersedes the warm paper of 2026-11-05:
   * a lighter NEUTRAL off-white canvas, white working surfaces, near-black for text and for the primary act, neutral
   * separators. Magenta is a sparse tertiary accent: the seal's ink, the small dot before something that waits
   * (`needs`), the rail's one count. It is no longer a link colour, a field or panel wash, a selection, or a button.
   * Success stays the quiet green, with its tick and its word; there is no red.
   *
   * Measured (WCAG 2.x relative luminance; `tests/parity/warmth-pass.test.ts` holds each pair to its floor):
   *   ink #171717 on surface #FFFFFF 17.9:1 · on paper #FAFAF9 17.2:1 · on sand #F1F1EF 15.9:1
   *   inkSecondary #5E5E5A on surface 6.5:1 · on paper 6.2:1 · on sand 5.8:1
   *   surface #FFFFFF on ink (the primary button's label) 17.9:1
   *   ok #3F6B5C on surface 6.0:1 · brand #9A0F5E on surface 8.1:1, on paper 7.7:1 (a dot, the seal, the count)
   *   controlLine #8A8A86 on surface 3.5:1, on paper 3.3:1 (a field's edge: 3:1 is the floor for a control's boundary)
   */
  color: {
    ok: '#3F6B5C',
    brand: '#9A0F5E',
    // What waits for the owner keeps the accent — as the small DOT before its words. The words themselves are ink on
    // every signed-in page (the owner theme, splitStyle.ts), so the accent is a mark and never a line of pink text.
    needs: '#9A0F5E',
    needsWash: '#F1F1EF',
    warn: '#171717',
    assistant: '#171717',
    assistantWash: '#F1F1EF',
    ink: '#171717',
    inkSecondary: '#5E5E5A',
    surface: '#FFFFFF',
    paper: '#FAFAF9',
    sand: '#F1F1EF',
    border: '#E4E4E1',
    // A field's or a quiet button's edge: darker than a separator, because a control's boundary must be seen (3:1).
    controlLine: '#8A8A86',
    // Where the keyboard is (the owner, 2026-12-01: no ink ring anywhere, "softer, not sharp, just like a soft glow"):
    // a pale tint of the brand, drawn blurred round what has the focus. His choice of softness over a 3:1 line.
    focusEdge: '#DDA6C5',
    okWash: '#FFFFFF',
    okLine: '#E4E4E1',
    warnWash: '#FFFFFF',
    warnLine: '#E4E4E1',
    orbGlow: '#9A0F5E',
    // The rail's ground (the owner, 2026-11-26): a soft gradient of the brand magenta, so the rail reads apart from
    // the page; the tile you are on sits on it in white with a faint magenta shadow. inkSecondary on railBottom 5.0:1.
    railTop: '#FCF3F8',
    railBottom: '#F3D9E7',
    railShadow: '#E2B8CF',
    // The conversation's voices (the owner, 2026-11-29: "highlighting the color of the conversations better"): what the
    // assistant said sits on a blush of the brand, the customer's words on sand, a person's own reply on ink. A wash, never
    // an edge. ink on voiceAssistant 15.1:1.
    voiceAssistant: '#F7E4EE',
    // A conversation gone quiet (the owner, 2026-11-30: "in the middle with a different color"): a warm amber on its own
    // wash, so it reads apart from the magenta of what waits for the owner. quiet on quietWash 5.2:1.
    quiet: '#8A5A00',
    quietWash: '#FBF0DC',
    // Why an Inbox row needs the owner (the owner, 2026-12-14: "those chips in multiple colours, same shade"): a person
    // asked for, in lavender, and a customer nobody answered yet, in a soft blue, beside the brand's blush (a reply that
    // waits) and the quiet amber (an order that waits). Not magentas. person on personWash 8.6:1, fresh on freshWash 7.2:1.
    reasonPerson: '#4B2C8F',
    reasonPersonWash: '#EFE9FB',
    reasonFresh: '#1F4E8A',
    reasonFreshWash: '#E6EEFA',
    // The channels' own colours (the owner, 2026-11-26: "use the exact colors and icons of each channel"), for their
    // logos alone (brandLogos.ts): WhatsApp's green, Telegram's blue, TikTok's cyan and red, Instagram's gradient.
    logoWhatsapp: '#25D366',
    logoTelegram: '#26A5E4',
    logoShopify: '#95BF47',
    // The switchboard (2026-12-01): the marks of the other places and tools a workspace connects, each in its own colour.
    logoMessenger: '#00B2FF',
    logoStripe: '#635BFF',
    logoXero: '#13B5EA',
    logoQuickbooks: '#2CA01C',
    logoOdoo: '#714B67',
    logoSheets: '#34A853',
    logoTiktokCyan: '#25F4EE',
    logoTiktokRed: '#FE2C55',
    logoInstagram1: '#FFD600',
    logoInstagram2: '#FF7A00',
    logoInstagram3: '#FF0069',
    logoInstagram4: '#D300C5',
    logoInstagram5: '#7638FA',
    // Seal artwork and favicon retain their supplied colours.
    coin: '#5A0A2E',
    coinGround: '#F5F1EA',
  },
  /**
   * A colour by the JOB it does, named after one of the palette's own (never a
   * new value): `--color-<job>` is the palette's variable. One line here moves
   * a job to another shade.
   *
   *   navActive  the rail's entry you are on: its icon, filled (the icons run,
   *              2026-10-04). The owner asked for it "filled and in deep
   *              magenta", so it is `needs`. Deep also says "needs you", and
   *              the two stay apart by SHAPE: a filled icon is where you are;
   *              the needs dot (a small solid disc) is what waits for you,
   *              and it never sits on the filled icon. To draw it in the
   *              brand shade instead, write 'brand'.
   */
  // THE UI CORRECTION (2026-11-13): where you are, a link's line, a chosen tab and a ticked control are INK, not magenta.
  // `cue` is the accent as a MARK: the seal's ink, the dot before what waits, the rail's count. It is declared at the
  // root, so it stays the brand magenta where the owner theme turns the brand variable itself to ink.
  colorRole: { navActive: 'ink', accent: 'ink', cue: 'brand' } as const,
  spacingPx: [4, 8, 12, 16, 20, 24, 32, 40, 48] as const,   // V1: 64 retired, it was used nowhere
  /**
   * M49 — THE MEASURES. Three, and every width in the product is one of them.
   *
   * Before this there were four unrelated widths on one page: rules running to
   * one edge, prose wrapping at another, inputs at a third, and `main` capped
   * at a fourth. None of them agreed, and the effect was not minimalism — it
   * was the page looking unfinished. Restraint without alignment reads as
   * unfinished, not confident.
   *
   *   column — the content sheet. Everything sits inside it: rules, cards,
   *            forms, prose, buttons. Nothing gets its own arbitrary cap.
   *   prose  — a comfortable reading line WITHIN the column. Narrower is
   *            allowed; a different number is not.
   *   form   — an input is a target, not a canvas. A 40ch box is wide enough
   *            for a price, a rate, a term, and a factory name.
   *
   * `ch` for the inner two on purpose: they follow the type scale, so raising
   * the base size does not silently make a line of prose longer to read.
   */
  measure: { column: '1040px', prose: '62ch', form: '40ch' },
  // The controls pass (2026-11-25) — the height of each shared control: a field and a button on a desktop, the
  // touch target every control grows to under a finger, and the one page header's row.
  controlPx: { field: 40, button: 36, touch: 44, header: 56 } as Readonly<Record<'field' | 'button' | 'touch' | 'header', number>> | undefined,
  /**
   * THE WARMTH RUN (2026-10-03) — rounded for warmth. Every corner in the
   * product is one of these: a control (a field, a button), a card (a card, a
   * band, a grouped menu of rows, a panel of facts), a panel (the sheet that
   * springs up, the calendar's grid), a chip, a face. The warmth pass
   * (2026-10-04) named the rest: an input, a button and an image are controls;
   * a menu, a toast and a notice are cards; a dialog and a sheet are panels;
   * a pill, a tag and a face are chips. The re-audit
   * (w4-whole-17) held the app to it: a button beside a field shares its corner,
   * and a band above a list shares the list's.
   */
  // THE UI CORRECTION (2026-11-13, audit F05): fewer, tighter corners. A control 8, a card 12, a panel 16.
  radiusPx: { control: 8, card: 12, panel: 16, hero: 24, chip: 999 },
  /**
   * THE WARMTH RUN — customers' faces. A customer the channel gives no photo
   * of (e-mail, WhatsApp) is a coloured initial: one of these eight, chosen by
   * their id so it never changes.
   *
   * The warmth pass (2026-10-04) — "let the customer faces carry real colour
   * across every page": the pale pastels became eight full, warm mid-tones
   * with the letter in white — blue, teal, olive, ochre, orange, violet,
   * petrol, cocoa — so a face is the most colourful thing on a page and never
   * a signal. Each white letter is ≥ 4.5:1 on its ground; each hue sits at
   * least 40° (CIELAB) from both magentas and is not the ok green's or the
   * failed red's (ΔE ≥ 25 from each); `warmth-pass.test.ts` computes all eight.
   */
  faceTint: [
    { bg: '#3366A8', fg: '#FFFFFF' },
    { bg: '#187A70', fg: '#FFFFFF' },
    { bg: '#6B7320', fg: '#FFFFFF' },
    { bg: '#8C6B0A', fg: '#FFFFFF' },
    { bg: '#AD5C14', fg: '#FFFFFF' },
    { bg: '#6450B0', fg: '#FFFFFF' },
    { bg: '#0F7085', fg: '#FFFFFF' },
    { bg: '#8A5A3C', fg: '#FFFFFF' },
  ],
  /**
   * Rule 172 (2026-12-12) — a person's own colour on Team and on their seat. The owner: "I like the multiple color
   * things … make them better": eight brighter hues than the faces' (indigo, teal, green, orange-red, violet, ocean,
   * amber, rose), each still ≥ 4.5:1 under a white letter. The page mixes each with white for its light shades.
   */
  teamTint: ['#4150D8', '#0B7A72', '#3F7A1E', '#C2410C', '#7444D6', '#0A6EA6', '#9C5F00', '#BE123C'],
  /** Nomi's own colour among the team's: the brand's magenta, which the owner shell otherwise keeps for its few accents. */
  teamAssistant: '#9A0F5E',
  /** Flat surfaces use a thin border; the approved theme has no card shadows. */
  shadow: {
    lift1: 'none',
    lift2: 'none',
  },
  /**
   * THE MOTION PASS (2026-10-04) — the owner: "Motion is wired but unfeelable:
   * an 8 px rise that is 90% done within 100 ms." Everything that arrives now
   * lands in about 220 ms, travels far enough to be seen, and settles; what
   * leaves goes in about 160 ms. (docs/architecture/MOTION-TRUTH.md measured the before.)
   *
   *   fast    160 ms  a hover, a press and its release, anything leaving
   *   normal  220 ms  anything arriving: a notice, the draft card, a dialog, a toast, a face
   *   max     250 ms  the profile card and the page coming in; one breath of the dots
   *   step     40 ms  the gap between one face (or one menu group) and the next
   *
   * The owner's band is 200–250 ms for what lands; nothing runs longer than 250.
   */
  motionMs: { fast: 160, normal: 220, max: 250, step: 40 },  // nothing moves under reduced motion
  /**
   * THE ONE CURVE for what arrives: an ease-out with a gentle deceleration
   * (the classic quadratic): 45 per cent of the way at a quarter of the time,
   * three quarters at half, settling over the last third. The old curve
   * (0.2, 0, 0, 1) did 60 per cent in the first quarter, so a 200 ms rise read
   * as 70 ms. Nothing overshoots on it.
   */
  motionEase: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  /** What leaves accelerates away (its mirror), over `fast`. */
  motionEaseIn: 'cubic-bezier(0.55, 0.085, 0.68, 0.53)',
  /**
   * THE WARMTH RUN (2026-10-03) — one exception to the one curve: the profile
   * card springs up (a small overshoot, over `motionMs.max` since the motion
   * pass). Nothing else uses it; under reduced motion nothing moves.
   */
  motionSpring: 'cubic-bezier(0.34, 1.3, 0.64, 1)',
  /**
   * How far each thing travels (px), so it is seen: the old rise was 8 and a
   * fold 4. `nudge` is a rail icon lifting under the pointer; `sheet` the
   * profile card springing up (on a phone it comes from the screen's foot).
   */
  motionTravelPx: { nudge: 2, fold: 8, page: 12, rise: 16, toast: 24, sheet: 48 },
  /** A pressed control settles to `press`; a dialog grows in from `enter`. */
  motionScale: { press: 0.97, enter: 0.96 },
  /**
   * PHASE 4 OF THE UI REBUILD (2026-10-02) — THE SIGNALS. Each signal
   * has a SHAPE as well as a colour, so it is still said in greyscale, to an
   * eye that does not tell the hues apart, and on a phone in the sun:
   *
   *   ok         ✓  green          it went, it is on, it is done
   *   waiting    ●  deep magenta   it waits for you (`--color-needs`): the
   *                                NEEDS DOT, a solid disc the stylesheet
   *                                draws, the same size in every script
   *   failed     ✕  red            it did not happen, it did not reach them
   *
   * The assistant was a fourth, a four-pointed star; the icons run (2026-10-04)
   * took it out. "The assistant did this" is the light magenta with its NAME
   * TAG where it labels words, and its slot (`agentMark`) where it is a mark.
   *
   * The identity system (2026-10-04): waiting was the open ring ○, which a
   * chore also wore in stone — two rings told apart by colour alone. Now a
   * customer waiting is the SOLID disc, and a chore keeps the open ring
   * (`chore`), so the two are two shapes.
   *
   * The stylesheet draws the shape before a state's words (`::before`, read
   * from here; the needs dot is drawn as a disc); a renderer that draws a
   * shape on its own takes it from `signalMark` (layout.ts).
   * `phase4-colour.test.ts` holds every use of a signal colour in the
   * stylesheet to one of these, with its shape.
   */
  signal: { ok: '✓', waiting: '●', failed: '✕' },
  /**
   * Something left TO DO that is not a customer waiting — a setup step, a
   * hold, a check: the OPEN ring, in the secondary ink (`todoMark`, layout.ts).
   */
  chore: '○',
  /** Status chip: canonical five statuses (vocabulary.STATUS) → semantic color key. */
  statusChip: {
    已处理: 'ok',
    等你审批: 'needs',     // the warmth pass: waiting for the owner is the deep magenta
    学习中: 'inkSecondary',
    已晋升: 'ok',
    夜班中: 'inkSecondary',   // highlight retired 2026-09-29: its uses became weight
  },
} as const;

/**
 * THE PUBLIC PAGES KEEP THE THEME THEY HAD (2026-11-13). The UI correction's Block 1 changes the signed-in app; the
 * website, the legal pages, the customer's documents and the web chat are Block 8's (audit F42, F43; F45 is deferred
 * by the owner to the later site redesign), and the site is held byte for byte by `site-bytes.test.ts`.
 * So `publicDocument()` emits these — the values of 84cb4580, unchanged — until that block moves them.
 *
 * NOT THE DOOR. The sign-in pages (`/login`, `/login?with=code`, `/signup`, `/login/forgot`) draw from DESIGN_TOKENS
 * and so took Block 1's canvas, field edge and corners with the signed-in app (and the installable app's manifest its
 * background). An earlier note here said the door kept these values; it did not, and the supervisor accepted the new
 * tokens there on 2026-11-13 as the target direction. Their layout and words are still Block 8's (F42, F43).
 */
export const PUBLIC_TOKENS = {
  ...DESIGN_TOKENS,
  // The public pages keep their reading scale and draw no workspace control: the controls pass (2026-11-25) is the workspace's.
  controlPx: undefined,
  font: { ...DESIGN_TOKENS.font, sizePx: { caption: 13, small: 15, base: 17, title: 20, display: 26, hero: 34, overviewTitle: 44, overviewPhone: 36, overviewMoney: 40, faceHead: 26, faceFigure: 40, faceTitle: 44 }, lineHeight: { en: 1.6, zh: 1.7, ar: 1.75, es: 1.6, fr: 1.6 } },
  color: {
    ok: '#3F6B5C',
    brand: '#9A0F5E',
    needs: '#9A0F5E',
    needsWash: '#F9EAF2',
    warn: '#171717',
    assistant: '#171717',
    assistantWash: '#F9EAF2',
    ink: '#171717',
    inkSecondary: '#625D57',
    surface: '#FFFDFA',
    paper: '#F7F3EE',
    sand: '#EDE7DF',
    border: '#DED7CF',
    okWash: '#FFFDFA',
    okLine: '#DED7CF',
    warnWash: '#FFFDFA',
    warnLine: '#DED7CF',
    orbGlow: '#9A0F5E',
    // The same focus mark as the workspace's.
    focusEdge: '#DDA6C5',
    // Seal artwork and favicon retain their supplied colours.
    coin: '#5A0A2E',
    coinGround: '#F5F1EA',
  },
  colorRole: { navActive: 'needs', accent: 'needs' },
  radiusPx: { control: 12, card: 16, panel: 20, hero: 24, chip: 999 },
} as const;

/*
 * M7's `MOTION_SPECS` (approveTap, quoteReveal, sendFlight, statusChange) and
 * `REDUCED_MOTION_RULE` were RETIRED with the motion pass (2026-10-04): they
 * described a PWA that never existed, nothing imported them, and two of their
 * values (300 ms, linear) were outside the owner's range. The motion the
 * product has is `motionMs`, `motionEase`, `motionTravelPx` and `motionScale`
 * above, drawn by the shell's stylesheet (`MOTION_CSS`, layout.ts).
 */

/** Shared overview layout tokens. Legacy names remain until their owning areas migrate. */
export const SPLIT_TOKENS = {
  color: {
    jade: '#3F6B5C',
    jadeWash: '#FFFFFF',
    // Legacy names: what was ochre, then magenta, is ink since the UI correction (2026-11-13). `magenta` is the accent dot.
    ochre: '#171717',
    ochreText: '#171717',
    ochreWash: '#FFFFFF',
    wine: '#5A0A2E',
    magenta: '#9A0F5E',
    onSend: '#FFFFFF',
    neutral: '#F1F1EF',
    washInk: '#5E5E5A',
    washHalo: '#8A8A86',
  },
  size: { caption: 13, small: 15, base: 17, name: 20, question: 26, money: 32, title: 26, titlePhone: 24, moneyPhone: 28 },
  radius: { panel: 12, control: 8, thumb: 8, chip: 999 },
  space: { 4: 4, 8: 8, 12: 12, 16: 16, 20: 20, 24: 24, 32: 32 },
} as const;
