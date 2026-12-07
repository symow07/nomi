/**
 * B3 (jury fix, AGENT-11) — the measuring set for FAQ_ANSWER_MIN_RELEVANCE (src/pipeline/turn.ts).
 *
 * Each row: a customer's question, a taught answer (its label and its text), and whether that answer is the right one
 * to send WORD FOR WORD. "Right" is strict: the answer must answer this question for this product, not a neighbour's.
 * A row marked false is a question the taught answer does not answer (the blush asked about with the lipsticks'
 * answer). Below the threshold nothing is lost: the writer answers from the same fact, guarded.
 */
export type TaughtPair = { readonly question: string; readonly label: string; readonly content: string; readonly verbatim: boolean };

const SHIP = { label: 'How long does shipping take', content: 'We deliver in 5 to 7 working days.' };
const RETURNS = { label: 'Return policy', content: 'Unused items can be returned within 14 days.' };
const PAY = { label: 'Payment methods', content: 'We accept card, PayPal and bank transfer.' };
const VEGAN = { label: 'Is it vegan', content: 'All our lipsticks are vegan and cruelty free.' };
const STORE = { label: 'Do you have a store', content: 'We sell online only.' };
const LOGO = { label: 'Logo print price', content: 'Yes — one-colour logo print, $2.05/pc for 3,000 pcs, lead time 20 days.' };
const HOURS = { label: 'Opening hours', content: 'We answer from 9 to 6, Monday to Friday.' };

export const TAUGHT_PAIRS: readonly TaughtPair[] = [
  { question: 'how long does shipping take?', ...SHIP, verbatim: true },
  { question: 'how long is shipping', ...SHIP, verbatim: true },
  { question: 'do you ship to canada?', ...SHIP, verbatim: false },
  { question: 'how much is shipping?', ...SHIP, verbatim: false },
  { question: 'does the shipping include tracking?', ...SHIP, verbatim: false },
  { question: 'how long will my order take to arrive', ...SHIP, verbatim: true },
  { question: 'what is your return policy?', ...RETURNS, verbatim: true },
  { question: 'can I return it?', ...RETURNS, verbatim: true },
  { question: 'can I return a used lipstick?', ...RETURNS, verbatim: true },
  { question: 'do you accept returns on sale items', ...RETURNS, verbatim: true },
  { question: 'can I exchange the size?', ...RETURNS, verbatim: false },
  { question: 'what payment methods do you accept?', ...PAY, verbatim: true },
  { question: 'can i pay by card', ...PAY, verbatim: true },
  { question: 'is the lipstick vegan?', ...VEGAN, verbatim: true },
  { question: 'is the blush vegan?', ...VEGAN, verbatim: false },
  { question: 'is it waterproof?', ...VEGAN, verbatim: false },
  { question: 'how much is the lipstick?', label: 'Lipstick price', content: 'The lipstick is $12.', verbatim: true },
  { question: 'how much is shipping to canada?', label: 'Shipping price', content: 'Shipping is free over $50.', verbatim: true },
  { question: 'do you have the shopping bag in blue?', label: 'Shopping bag colours', content: 'It comes in red and natural.', verbatim: true },
  { question: 'do you have a store in paris?', ...STORE, verbatim: true },
  { question: 'where are you based?', ...STORE, verbatim: false },
  { question: 'what is the price for logo print?', ...LOGO, verbatim: true },
  { question: 'can you print my logo?', ...LOGO, verbatim: true },
  { question: 'hello', ...HOURS, verbatim: false },
  { question: 'are you open on sunday?', ...HOURS, verbatim: true },
  { question: 'what are your opening hours', ...HOURS, verbatim: true },
];
