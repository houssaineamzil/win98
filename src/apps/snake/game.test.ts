import { describe, expect, it } from "vitest";
import type { Cell, Direction } from "@/shared/direction";
import {
  COLUMNS,
  type Game,
  newGame,
  ROWS,
  step,
  stepTime,
  turn,
} from "./game";

const first = () => 0;
const last = () => 0.9999;
const start = (changes: Partial<Game> = {}): Game => ({
  ...newGame({ speed: "normal", hasWalls: true }, last),
  phase: "playing",
  ...changes,
});
const walk = (game: Game, ...moves: Direction[]) =>
  moves.reduce((now, direction) => step(turn(now, direction), last), game);

describe("the snake", () => {
  it("waits for the first key", () => {
    const game = newGame({ speed: "normal", hasWalls: true }, last);
    expect(step(game, last)).toBe(game);
    expect(turn(game, "right").phase).toBe("playing");
  });

  it("moves without growing", () => {
    const game = step(start(), last);
    expect(game.body).toEqual([
      { x: 7, y: 7 },
      { x: 6, y: 7 },
      { x: 5, y: 7 },
    ]);
  });

  it("never turns back into itself, also with two quick keys", () => {
    expect(turn(start(), "left").turns).toEqual([]);
    const quick = turn(turn(start(), "up"), "left");
    expect(quick.turns).toEqual(["up", "left"]);
    expect(step(step(quick, last), last).body[0]).toEqual({ x: 5, y: 6 });
  });

  it("grows and scores with an apple, which comes back elsewhere", () => {
    const game = step(start({ apple: { x: 7, y: 7 } }), first);
    expect(game.body).toHaveLength(4);
    expect(game).toMatchObject({ score: 10, eaten: 1, apple: { x: 0, y: 0 } });
    expect(stepTime(game)).toBeLessThan(stepTime(start()));
  });

  it("dies in itself, but may follow its tail", () => {
    const body: Game["body"] = [
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 4, y: 6 },
      { x: 5, y: 6 },
    ];
    expect(walk(start({ body }), "down").phase).toBe("playing");
    const longer: Game["body"] = [...body, { x: 6, y: 6 }];
    expect(walk(start({ body: longer }), "down").phase).toBe("lost");
  });

  it("dies in a wall, or comes back on the other side", () => {
    const body: Game["body"] = [{ x: COLUMNS - 1, y: 3 }];
    expect(step(start({ body }), last).phase).toBe("lost");
    const open = step(start({ body, hasWalls: false }), last);
    expect(open).toMatchObject({ phase: "playing", body: [{ x: 0, y: 3 }] });
  });

  it("wins when nothing is left", () => {
    const cells: Cell[] = [];
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLUMNS; x += 1) cells.push({ x, y });
    }
    const [apple = { x: 0, y: 0 }, head = { x: 1, y: 0 }, ...rest] = cells;
    const game = start({ body: [head, ...rest], direction: "left", apple });
    expect(step(game, last)).toMatchObject({ phase: "won", apple: null });
  });
});
