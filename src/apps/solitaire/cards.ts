/** From 0 to 51: clubs, diamonds, hearts and spades, each from ace to king. */
export type Card = number;

const RANKS = 13;
export const DECK_SIZE = 52;
export const KING = 13;

const suitNames = ["clubs", "diamonds", "hearts", "spades"] as const;
const rankNames = new Map([
  [1, "ace"],
  [11, "jack"],
  [12, "queen"],
  [KING, "king"],
]);

export const suitOf = (card: Card): number => Math.floor(card / RANKS);
export const rankOf = (card: Card): number => (card % RANKS) + 1;
export const isRed = (card: Card): boolean =>
  suitOf(card) === 1 || suitOf(card) === 2;

export const cardName = (card: Card): string => {
  const rank = rankOf(card);
  return `${rankNames.get(rank) ?? rank} of ${suitNames[suitOf(card)]}`;
};

export const shuffled = (random: () => number): readonly Card[] => {
  const left = Array.from({ length: DECK_SIZE }, (_, card) => card);
  const deck: Card[] = [];
  while (left.length > 0) {
    deck.push(...left.splice(Math.floor(random() * left.length), 1));
  }
  return deck;
};
