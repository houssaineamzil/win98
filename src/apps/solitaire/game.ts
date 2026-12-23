import { type Card, DECK_SIZE, isRed, KING, rankOf, suitOf } from "./cards";

export type Scoring = "standard" | "vegas" | "none";

export interface Rules {
  readonly draw: 1 | 3;
  readonly scoring: Scoring;
  readonly isTimed: boolean;
}

export interface Column {
  readonly faceDown: readonly Card[];
  readonly faceUp: readonly Card[];
}

export interface Game {
  readonly rules: Rules;
  /** Every pile goes from bottom to top. */
  readonly stock: readonly Card[];
  readonly waste: readonly Card[];
  /** How many cards of the waste lie side by side. */
  readonly fanned: number;
  readonly foundations: readonly (readonly Card[])[];
  readonly columns: readonly Column[];
  /** How often the waste was turned over to become the stock again. */
  readonly redeals: number;
  readonly score: number;
  readonly seconds: number;
  /** The clock waits for the first move. */
  readonly hasStarted: boolean;
}

export type Pile =
  | { readonly kind: "waste" }
  | { readonly kind: "foundation"; readonly index: number }
  | { readonly kind: "column"; readonly index: number };

const COLUMNS = 7;
const FOUNDATIONS = 4;
const VEGAS_STAKE = 52;

/** `carried` is what is left from earlier Vegas games. */
export const deal = (
  rules: Rules,
  deck: readonly Card[],
  carried = 0,
): Game => {
  const columns = Array.from({ length: COLUMNS }, (_, index) => {
    const start = (index * (index + 1)) / 2;
    const cards = deck.slice(start, start + index + 1);
    return { faceDown: cards.slice(0, -1), faceUp: cards.slice(-1) };
  });
  return {
    rules,
    stock: deck.slice((COLUMNS * (COLUMNS + 1)) / 2).toReversed(),
    waste: [],
    fanned: 0,
    foundations: Array.from({ length: FOUNDATIONS }, () => []),
    columns,
    redeals: 0,
    score: rules.scoring === "vegas" ? carried - VEGAS_STAKE : 0,
    seconds: 0,
    hasStarted: false,
  };
};

export const isWon = ({ foundations }: Game): boolean =>
  foundations.flat().length === DECK_SIZE;

type Points = Partial<Record<Scoring, number>>;

/** Only Vegas goes below zero. */
const withPoints = (game: Game, points: Points): Game => {
  const { scoring } = game.rules;
  const score = game.score + (points[scoring] ?? 0);
  return { ...game, score: scoring === "vegas" ? score : Math.max(0, score) };
};

/** In Vegas you may only go through the cards once per card you draw. */
export const canRedeal = ({ rules, redeals, waste }: Game): boolean =>
  waste.length > 0 && (rules.scoring !== "vegas" || redeals + 1 < rules.draw);

/** Turns over the next cards, or the whole waste when there are none left. */
export const drawCards = (game: Game): Game => {
  const { stock, waste, rules } = game;
  if (stock.length > 0) {
    const drawn = stock.slice(-rules.draw).toReversed();
    return {
      ...game,
      stock: stock.slice(0, -rules.draw),
      waste: [...waste, ...drawn],
      fanned: drawn.length,
      hasStarted: true,
    };
  }
  if (!canRedeal(game)) return game;
  const redeals = game.redeals + 1;
  const penalty = rules.draw === 1 ? -100 : -20;
  return withPoints(
    { ...game, stock: waste.toReversed(), waste: [], fanned: 0, redeals },
    { standard: redeals >= rules.draw ? penalty : 0 },
  );
};

/** Turns over the top card of a column, once nothing lies on it. */
export const turnCard = (game: Game, index: number): Game => {
  const column = game.columns[index];
  const card = column?.faceDown.at(-1);
  if (!column || column.faceUp.length > 0 || card === undefined) return game;
  const turned = { faceDown: column.faceDown.slice(0, -1), faceUp: [card] };
  return withPoints(
    {
      ...game,
      columns: game.columns.with(index, turned),
      hasStarted: true,
    },
    { standard: 5 },
  );
};

/** The cards that can be picked up from a pile. */
export const openCards = (game: Game, pile: Pile): readonly Card[] => {
  switch (pile.kind) {
    case "waste":
      return game.waste.slice(-1);
    case "foundation":
      return game.foundations[pile.index]?.slice(-1) ?? [];
    case "column":
      return game.columns[pile.index]?.faceUp ?? [];
  }
};

const accepts = (game: Game, to: Pile, cards: readonly Card[]): boolean => {
  const [card] = cards;
  const top = openCards(game, to).at(-1);
  if (card === undefined || to.kind === "waste") return false;
  if (to.kind === "foundation") {
    if (cards.length > 1) return false;
    if (top === undefined) return rankOf(card) === 1;
    return suitOf(card) === suitOf(top) && rankOf(card) === rankOf(top) + 1;
  }
  if (top === undefined) {
    // A card that is still face down has to be turned over first.
    const isEmpty = game.columns[to.index]?.faceDown.length === 0;
    return isEmpty && rankOf(card) === KING;
  }
  return isRed(card) !== isRed(top) && rankOf(card) === rankOf(top) - 1;
};

const take = (game: Game, from: Pile, count: number): Game => {
  switch (from.kind) {
    case "waste":
      return {
        ...game,
        waste: game.waste.slice(0, -count),
        fanned: Math.max(1, game.fanned - count),
      };
    case "foundation": {
      const cards = game.foundations[from.index] ?? [];
      const left = cards.slice(0, -count);
      return { ...game, foundations: game.foundations.with(from.index, left) };
    }
    case "column": {
      const column = game.columns[from.index];
      if (!column) return game;
      const left = { ...column, faceUp: column.faceUp.slice(0, -count) };
      return { ...game, columns: game.columns.with(from.index, left) };
    }
  }
};

const put = (
  game: Game,
  to: Exclude<Pile, { kind: "waste" }>,
  cards: readonly Card[],
): Game => {
  if (to.kind === "foundation") {
    const pile = [...(game.foundations[to.index] ?? []), ...cards];
    return { ...game, foundations: game.foundations.with(to.index, pile) };
  }
  const column = game.columns[to.index];
  if (!column) return game;
  const next = { ...column, faceUp: [...column.faceUp, ...cards] };
  return { ...game, columns: game.columns.with(to.index, next) };
};

const pointsFor = (from: Pile, to: Pile): Points => {
  if (from.kind === to.kind) return {};
  if (to.kind === "foundation") return { standard: 10, vegas: 5 };
  if (from.kind === "foundation") return { standard: -15, vegas: -5 };
  return { standard: 5 };
};

const BONUS = 700_000;
const SHORTEST_FOR_BONUS = 30;

const withBonus = (game: Game): Game => {
  const { rules, seconds } = game;
  if (!isWon(game) || !rules.isTimed || seconds < SHORTEST_FOR_BONUS) {
    return game;
  }
  return withPoints(game, { standard: Math.floor(BONUS / seconds) });
};

export const canMove = (
  game: Game,
  from: Pile,
  count: number,
  to: Pile,
): boolean => {
  if (from.kind === to.kind && from.kind !== "waste" && to.kind !== "waste") {
    if (from.index === to.index) return false;
  }
  const cards = openCards(game, from);
  return (
    count > 0 && count <= cards.length && accepts(game, to, cards.slice(-count))
  );
};

/** Moves the top `count` cards. The same game comes back if that's illegal. */
export const moveCards = (
  game: Game,
  from: Pile,
  count: number,
  to: Pile,
): Game => {
  if (to.kind === "waste" || !canMove(game, from, count, to)) return game;
  const cards = openCards(game, from).slice(-count);
  const moved = put(take(game, from, count), to, cards);
  return withBonus(
    withPoints({ ...moved, hasStarted: true }, pointsFor(from, to)),
  );
};

/** Sends the top card of a pile to the foundation it belongs on. */
export const sendHome = (game: Game, from: Pile): Game => {
  if (from.kind === "foundation") return game;
  const index = game.foundations.findIndex((_pile, place) =>
    canMove(game, from, 1, { kind: "foundation", index: place }),
  );
  return index < 0
    ? game
    : moveCards(game, from, 1, { kind: "foundation", index });
};

const sources: readonly Pile[] = [
  { kind: "waste" },
  ...Array.from(
    { length: COLUMNS },
    (_, index): Pile => ({
      kind: "column",
      index,
    }),
  ),
];

/** Sends every card home that can go there. */
export const sendAllHome = (game: Game): Game => {
  const next = sources.reduce(sendHome, game);
  return next === game ? game : sendAllHome(next);
};

/** One second later. Slow players lose points. */
export const tick = (game: Game): Game => {
  const seconds = game.seconds + 1;
  return withPoints(
    { ...game, seconds },
    { standard: seconds % 10 === 0 ? -2 : 0 },
  );
};
