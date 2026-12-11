/**
 * Rule 159 (0274) — WHERE THE VAULT'S KNOW-HOW COMES FROM.
 *
 * Every entry in the vault (knowHowVault.ts) is Nomi's own wording of a principle, never a copied passage. This is
 * the list of works each one cites, so the owner (and a reader of the thesis) can check where an idea came from.
 * `kind` says what the work is to us:
 *   · `public_domain` — the full text is free to read and reuse (published before 1929, or a government work);
 *   · `open_licence`  — free to reuse under its licence (Creative Commons), credited here;
 *   · `book`          — a published book under copyright: only its ideas are summed up, in our own words;
 *   · `research`      — a published study or model, summed up in our own words.
 * Pure data.
 */

export const KNOW_HOW_SOURCE_KINDS = ['public_domain', 'open_licence', 'book', 'research'] as const;
export type KnowHowSourceKind = (typeof KNOW_HOW_SOURCE_KINDS)[number];

export interface KnowHowSource {
  readonly id: string;
  readonly title: string;
  readonly author: string;
  readonly year: number;
  readonly kind: KnowHowSourceKind;
  readonly url?: string;
}

export const KNOW_HOW_SOURCES: readonly KnowHowSource[] = [
  { id: 'sheldon-1911', title: 'The Art of Selling', author: 'Arthur Frederick Sheldon', year: 1911, kind: 'public_domain',
    url: 'https://archive.org/details/artofsellingfors00shel' },
  { id: 'scott-1911', title: 'Influencing Men in Business', author: 'Walter Dill Scott', year: 1911, kind: 'public_domain',
    url: 'https://www.gutenberg.org/ebooks/search/?query=Influencing+Men+in+Business' },
  { id: 'marden-1916', title: 'Selling Things', author: 'Orison Swett Marden', year: 1916, kind: 'public_domain',
    url: 'https://www.gutenberg.org/ebooks/search/?query=Selling+Things+Marden' },
  { id: 'lewis-aida', title: 'AIDA: attention, interest, desire, action', author: 'Elias St. Elmo Lewis (as described on Wikipedia)',
    year: 1898, kind: 'open_licence', url: 'https://en.wikipedia.org/wiki/AIDA_(marketing)' },
  { id: 'wiki-active-listening', title: 'Active listening', author: 'Wikipedia contributors (CC BY-SA 4.0)', year: 2024,
    kind: 'open_licence', url: 'https://en.wikipedia.org/wiki/Active_listening' },
  { id: 'wiki-negotiation', title: 'Negotiation', author: 'Wikipedia contributors (CC BY-SA 4.0)', year: 2024, kind: 'open_licence',
    url: 'https://en.wikipedia.org/wiki/Negotiation' },
  { id: 'wiki-service-recovery', title: 'Service recovery paradox', author: 'Wikipedia contributors (CC BY-SA 4.0)', year: 2024,
    kind: 'open_licence', url: 'https://en.wikipedia.org/wiki/Service_recovery_paradox' },
  { id: 'plain-language', title: 'Federal Plain Language Guidelines', author: 'U.S. Plain Language Action and Information Network',
    year: 2011, kind: 'public_domain', url: 'https://www.plainlanguage.gov/guidelines/' },
  { id: 'carnegie-1936', title: 'How to Win Friends and Influence People', author: 'Dale Carnegie', year: 1936, kind: 'book' },
  { id: 'bettger-1947', title: 'How I Raised Myself from Failure to Success in Selling', author: 'Frank Bettger', year: 1947, kind: 'book' },
  { id: 'fisher-ury-1981', title: 'Getting to Yes', author: 'Roger Fisher, William Ury', year: 1981, kind: 'book' },
  { id: 'cialdini-1984', title: 'Influence: The Psychology of Persuasion', author: 'Robert B. Cialdini', year: 1984, kind: 'book' },
  { id: 'rackham-1988', title: 'SPIN Selling', author: 'Neil Rackham', year: 1988, kind: 'book' },
  { id: 'voss-2016', title: 'Never Split the Difference', author: 'Chris Voss, Tahl Raz', year: 2016, kind: 'book' },
  { id: 'brown-levinson-1987', title: 'Politeness: Some Universals in Language Usage', author: 'Penelope Brown, Stephen C. Levinson',
    year: 1987, kind: 'research' },
  { id: 'mccollough-1992', title: 'The recovery paradox: an examination of consumer satisfaction in relation to disconfirmation, service quality, and attribution based theories',
    author: 'Michael A. McCollough, Sundar G. Bharadwaj', year: 1992, kind: 'research' },
  { id: 'heskett-1994', title: 'Putting the Service-Profit Chain to Work', author: 'James L. Heskett and others', year: 1994, kind: 'research' },
  { id: 'iyengar-lepper-2000', title: 'When choice is demotivating: Can one desire too much of a good thing?',
    author: 'Sheena S. Iyengar, Mark R. Lepper', year: 2000, kind: 'research' },
] as const;
