import { describe, expect, it } from "vitest";
import { type Card, cardName, shuffled } from "./cards";
import {
  type Column,
  canRedeal,
  deal,
  drawCards,
  type Game,
  isWon,
  moveCards,
  type Pile,
  type Rules,
  sendAllHome,
  sendHome,
  tick,
  turnCard,
} from "./game";

const standard: Rules = { draw: 3, scoring: "standard", isTimed: true };
const suits = "CDHS";
const ranks = ["A", ..."23456789", "10", "J", "Q", "K"];

/** `"QH"` is the queen of hearts. */
const card = (name: string): Card =>
  suits.indexOf(name.slice(-1)) * 13 + ranks.indexOf(name.slice(0, -1));
const cards = (names: string): readonly Card[] =>
  names.split(" ").filter(Boolean).map(card);

const up = (names: string, faceDown = ""): Column => ({
  faceDown: cards(faceDown),
  faceUp: cards(names),
});

const table = (
  changes: Partial<Omit<Game, "columns">> & {
    readonly columns?: readonly Column[];
  },
): Game => {
  const { columns = [], ...rest } = changes;
  return {
    ...deal(standard, []),
    ...rest,
    columns: Array.from({ length: 7 }, (_, index) => columns[index] ?? up("")),
  };
};

const waste: Pile = { kind: "waste" };
const column = (index: number): Pile => ({ kind: "column", index });
const foundation = (index: number): Pile => ({ kind: "foundation", index });

const allCards = (game: Game) =>
  [
    ...game.stock,
    ...game.waste,
    ...game.foundations.flat(),
    ...game.columns.flatMap(({ faceDown, faceUp }) => [...faceDown, ...faceUp]),
  ].toSorted((a, b) => a - b);

describe("dealing", () => {
  it("uses every card once", () => {
    const game = deal(standard, shuffled(Math.random));
    expect(allCards(game)).toEqual(Array.from({ length: 52 }, (_, n) => n));
    expect(game.columns.map(({ faceDown }) => faceDown.length)).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
    expect(game.stock).toHaveLength(24);
  });

  it("knows its cards", () => {
    expect(cardName(card("AC"))).toBe("ace of clubs");
    expect(cardName(card("10H"))).toBe("10 of hearts");
    expect(cardName(card("KS"))).toBe("king of spades");
  });
});

describe("the stock", () => {
  const stock = cards("5C 4C 3C 2C AC");

  it("gives three cards, and the last one can be played", () => {
    const game = drawCards(table({ stock }));
    expect(game.waste).toEqual(cards("AC 2C 3C"));
    expect(game.fanned).toBe(3);
    const rest = drawCards(game);
    expect(rest.waste).toEqual(cards("AC 2C 3C 4C 5C"));
    expect(rest.fanned).toBe(2);
  });

  it("starts again in the same order", () => {
    const game = drawCards(drawCards(drawCards(table({ stock }))));
    expect(game.stock).toEqual(stock);
    expect(game.waste).toEqual([]);
  });

  it("costs points after enough times through", () => {
    const redeal = (rules: Rules, redeals: number) =>
      drawCards(table({ rules, redeals, waste: cards("AC"), score: 500 }));
    expect(redeal(standard, 0).score).toBe(500);
    expect(redeal(standard, 2).score).toBe(480);
    expect(redeal({ ...standard, draw: 1 }, 0).score).toBe(400);
  });

  it("runs out in Vegas", () => {
    const vegas = (draw: 1 | 3, redeals: number) =>
      canRedeal(
        table({
          rules: { ...standard, scoring: "vegas", draw },
          redeals,
          waste: cards("AC"),
        }),
      );
    expect(vegas(1, 0)).toBe(false);
    expect(vegas(3, 1)).toBe(true);
    expect(vegas(3, 2)).toBe(false);
  });
});

describe("moving", () => {
  it("builds columns down in alternating colours", () => {
    const game = table({
      columns: [up("8S 7H"), up("9D"), up("9C"), up("8C")],
    });
    const moved = moveCards(game, column(0), 2, column(1));
    expect(moved.columns[1]?.faceUp).toEqual(cards("9D 8S 7H"));
    expect(moveCards(game, column(0), 2, column(2))).toBe(game);
    expect(moveCards(game, column(0), 1, column(2))).toBe(game);
    expect(moveCards(game, column(0), 1, column(3)).columns[3]?.faceUp).toEqual(
      cards("8C 7H"),
    );
  });

  it("only puts kings in empty columns", () => {
    const game = table({ columns: [up("KS QH"), up("QC"), up("", "2C")] });
    expect(moveCards(game, column(0), 2, column(5))).not.toBe(game);
    expect(moveCards(game, column(1), 1, column(5))).toBe(game);
    // Not empty: its card is face down.
    expect(moveCards(game, column(0), 2, column(2))).toBe(game);
  });

  it("builds foundations up in one suit, one card at a time", () => {
    const game = table({
      foundations: [cards("AC"), [], [], []],
      columns: [up("2C"), up("2S"), up("3H 2C"), up("AH")],
    });
    expect(moveCards(game, column(0), 1, foundation(0)).score).toBe(10);
    expect(moveCards(game, column(1), 1, foundation(0))).toBe(game);
    expect(moveCards(game, column(2), 2, foundation(0))).toBe(game);
    expect(moveCards(game, column(0), 1, foundation(1))).toBe(game);
    expect(moveCards(game, column(3), 1, foundation(3))).not.toBe(game);
  });

  it("never puts cards back where they came from, or on the waste", () => {
    const game = table({ columns: [up("KS")], waste: cards("5C") });
    expect(moveCards(game, column(0), 1, column(0))).toBe(game);
    expect(moveCards(game, column(0), 1, waste)).toBe(game);
  });

  it("turns a card over only when nothing lies on it", () => {
    const game = table({ columns: [up("", "5C 6C"), up("KS", "7C")] });
    const turned = turnCard(game, 0);
    expect(turned.columns[0]).toEqual(up("6C", "5C"));
    expect(turned.score).toBe(5);
    expect(turnCard(game, 1)).toBe(game);
  });

  it("shows fewer cards side by side as the waste is played", () => {
    const game = table({
      waste: cards("2C 3C QH"),
      fanned: 3,
      columns: [up("KS")],
    });
    const moved = moveCards(game, waste, 1, column(0));
    expect(moved.fanned).toBe(2);
    expect(moved.score).toBe(5);
  });
});

describe("the score", () => {
  it("drops for taking a card back, but not below zero", () => {
    const game = table({
      foundations: [cards("AC 2C"), [], [], []],
      columns: [up("3H")],
      score: 10,
    });
    expect(moveCards(game, foundation(0), 1, column(0)).score).toBe(0);
  });

  it("counts dollars in Vegas, also below zero", () => {
    const vegas: Rules = { ...standard, scoring: "vegas" };
    expect(deal(vegas, []).score).toBe(-52);
    expect(deal(vegas, [], -20).score).toBe(-72);
    const game = {
      ...table({ columns: [up("AC")] }),
      rules: vegas,
      score: -52,
    };
    expect(sendHome(game, column(0)).score).toBe(-47);
  });

  it("drops two points every ten seconds", () => {
    let game = table({ score: 100 });
    for (let second = 0; second < 25; second += 1) game = tick(game);
    expect(game.score).toBe(96);
    expect(game.seconds).toBe(25);
  });
});

describe("winning", () => {
  const suit = (letter: string, last: number) =>
    cards(
      ranks
        .slice(0, last)
        .map((rank) => rank + letter)
        .join(" "),
    );

  it("sends everything home, and adds the bonus once", () => {
    const game = table({
      foundations: [suit("C", 11), suit("D", 13), suit("H", 13), suit("S", 13)],
      columns: [up("KC")],
      waste: cards("QC"),
      seconds: 100,
    });
    const won = sendAllHome(game);
    expect(isWon(won)).toBe(true);
    expect(won.score).toBe(7020);
  });

  it("leaves cards that have nowhere to go", () => {
    const game = table({ columns: [up("3C 2C"), up("AD")] });
    const next = sendAllHome(game);
    expect(next.foundations[0]).toEqual(cards("AD"));
    expect(next.columns[0]).toEqual(up("3C 2C"));
    expect(sendAllHome(next)).toBe(next);
  });
});
