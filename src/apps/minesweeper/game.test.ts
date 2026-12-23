import { describe, expect, it } from "vitest";
import {
  cellsAround,
  changeMark,
  type Game,
  minesLeft,
  newGame,
  openAround,
  openCell,
} from "./game";
import { allowedLevel, rankedLevels } from "./levels";

/** Builds a game in progress from a drawing. `*` is a mine. */
const playing = (...rows: readonly string[]): Game => {
  const level = {
    columns: rows[0]?.length ?? 0,
    rows: rows.length,
    mines: rows.join("").split("*").length - 1,
  };
  const hasMine = [...rows.join("")].map((character) => character === "*");
  return {
    ...newGame(level),
    phase: "playing",
    cells: hasMine.map((mine, index) => ({
      hasMine: mine,
      isOpen: false,
      mark: "none",
      minesAround: cellsAround(level, index).filter((other) => hasMine[other])
        .length,
    })),
  };
};

const draw = ({ cells, level }: Game): readonly string[] => {
  const text = cells
    .map(({ isOpen, mark, hasMine, minesAround }) => {
      if (!isOpen) return { none: "-", flag: "F", question: "?" }[mark];
      return hasMine ? "*" : `${minesAround}`;
    })
    .join("");
  return Array.from({ length: level.rows }, (_, row) =>
    text.slice(row * level.columns, (row + 1) * level.columns),
  );
};

const open = (game: Game, index: number) => openCell(game, index, Math.random);
const flag = (game: Game, index: number) => changeMark(game, index, true);

describe("a game", () => {
  it("never has a mine under the first click", () => {
    const level = { columns: 9, rows: 9, mines: 64 };
    for (let index = 0; index < 81; index += 1) {
      const game = open(newGame(level), index);
      expect(game.phase).not.toBe("lost");
      expect(game.cells.filter(({ hasMine }) => hasMine)).toHaveLength(64);
    }
  });

  it("lays every mine whatever the dice say", () => {
    for (const dice of [0, 0.5, 0.999999]) {
      const game = openCell(newGame(rankedLevels.expert), 0, () => dice);
      expect(game.cells.filter(({ hasMine }) => hasMine)).toHaveLength(99);
    }
  });

  it("opens an empty area up to its numbers, but not flags", () => {
    const game = playing("*----", "-----", "----*");
    expect(draw(open(flag(game, 3), 2))).toEqual(["-10F-", "1101-", "0001-"]);
  });

  it("does not run over the edge of a row", () => {
    expect([...cellsAround({ columns: 3, rows: 3, mines: 0 }, 2)]).toEqual([
      1, 4, 5,
    ]);
  });

  it("is lost on a mine, and then nothing moves", () => {
    const lost = open(playing("*-", "--"), 0);
    expect(lost.phase).toBe("lost");
    expect([...lost.exploded]).toEqual([0]);
    expect(open(lost, 1)).toBe(lost);
    expect(flag(lost, 1)).toBe(lost);
  });

  it("is won when only mines are left, which get their flags", () => {
    const won = open(playing("*--"), 2);
    expect(won.phase).toBe("won");
    expect(draw(won)).toEqual(["F10"]);
    expect(minesLeft(won)).toBe(0);
  });

  it("does not open a flag, but does open a question mark", () => {
    const flagged = flag(playing("*-*"), 1);
    expect(open(flagged, 1)).toBe(flagged);
    expect(draw(open(flag(flagged, 1), 1))).toEqual(["F2F"]);
  });

  it("goes through the marks, with or without question marks", () => {
    const flagged = flag(playing("*-"), 0);
    expect(draw(flag(flagged, 0))).toEqual(["?-"]);
    expect(draw(flag(flag(flagged, 0), 0))).toEqual(["--"]);
    expect(draw(changeMark(flagged, 0, false))).toEqual(["--"]);
  });

  it("counts below zero with too many flags", () => {
    expect(minesLeft(flag(flag(playing("*--"), 1), 2))).toBe(-1);
  });
});

describe("opening around a number", () => {
  const number = open(playing("*--*", "----"), 1);

  it("waits until the number has all of its flags", () => {
    expect(openAround(number, 1)).toBe(number);
  });

  it("opens the rest", () => {
    expect(draw(openAround(flag(number, 0), 1))).toEqual(["F11-", "111-"]);
  });

  it("explodes when a flag is wrong", () => {
    const lost = openAround(flag(number, 4), 1);
    expect(lost.phase).toBe("lost");
    expect([...lost.exploded]).toEqual([0]);
  });
});

describe("a custom board", () => {
  it("is brought back to what fits", () => {
    expect(allowedLevel({ columns: 99, rows: 99, mines: 999 })).toEqual({
      columns: 30,
      rows: 24,
      mines: 667,
    });
    expect(allowedLevel({ columns: 0, rows: -5, mines: 0 })).toEqual({
      columns: 9,
      rows: 9,
      mines: 10,
    });
  });
});
