import { describe, expect, it } from "vitest";
import {
  distanceOf,
  flip,
  type Game,
  headingTo,
  jump,
  MONSTER_AT,
  newGame,
  pass,
  points,
  steerTo,
  toggleFast,
  turn,
} from "./game";
import { createSlope, type ObstacleKind } from "./slope";

const never = () => 0.999;
const empty = (): Game => ({ ...newGame(1), slope: () => [] });
const withThing = (kind: ObstacleKind, y = 200): Game => ({
  ...newGame(1),
  slope: () => [{ id: "a", kind, x: 0, y }],
});
const run = (game: Game, seconds: number): Game => {
  let next = game;
  for (let time = 0; time < seconds; time += 0.05) {
    next = pass(next, 0.05, never);
  }
  return next;
};

describe("the slope", () => {
  it("is the same every time, with a free start", () => {
    const area = { left: -900, right: 900, top: -900, bottom: 2000 };
    const things = createSlope(7)(area);
    expect(createSlope(7)(area)).toEqual(things);
    expect(createSlope(8)(area)).not.toEqual(things);
    expect(things.length).toBeGreaterThan(100);
    expect(things.every(({ x, y }) => Math.hypot(x, y) > 130 && y >= 0)).toBe(
      true,
    );
  });
});

describe("the skier", () => {
  it("waits for the first key, then speeds up", () => {
    expect(run(empty(), 1).skier.y).toBe(0);
    const game = run(steerTo(empty(), 0), 3);
    expect(game.skier.speed).toBe(240);
    expect(distanceOf(game)).toBeGreaterThan(30);
    expect(run(toggleFast(game), 2).skier.speed).toBe(390);
  });

  it("turns, stops and steps aside", () => {
    let game = run(steerTo(empty(), 0), 1);
    game = turn(game, -1);
    expect(run(game, 1).skier.x).toBeLessThan(0);
    game = run(turn(turn(game, -1), -1), 2);
    expect(game.skier.speed).toBe(0);
    expect(turn(game, -1).skier.x).toBe(game.skier.x - 9);
  });

  it("follows the mouse", () => {
    expect(headingTo({ x: 0, y: 50 })).toBe(0);
    expect(headingTo({ x: 50, y: 50 })).toBe(2);
    expect(headingTo({ x: -80, y: 5 })).toBe(-3);
    expect(headingTo({ x: 5, y: -50 })).toBe(3);
  });

  it("crashes into a tree once, and gets past it afterwards", () => {
    let game = run(steerTo(withThing("tree"), 0), 2);
    expect(game.style).toBe(points.crash);
    game = run(game, 2);
    expect(game.skier.lying).toBe(0);
    game = run(steerTo(game, 0), 2);
    expect(game.style).toBe(points.crash);
    expect(game.skier.y).toBeGreaterThan(220);
  });

  it("jumps over a rock but not over a tree", () => {
    const at = (kind: ObstacleKind) => {
      let game = withThing(kind);
      game = steerTo(game, 0);
      while (game.skier.y < 160) game = pass(game, 0.02, never);
      return run(jump(game), 1);
    };
    expect(at("rock").style).toBe(0);
    expect(at("bigTree").style).toBe(points.crash);
  });

  it("gets points for a flip from a ramp, unless it is too late", () => {
    let game = steerTo(withThing("ramp", 150), 0);
    while (game.skier.height === 0) game = pass(game, 0.02, never);
    expect(run(flip(game), 3).style).toBe(points.flip + points.landing);
    while (game.skier.lift > -100) game = pass(game, 0.02, never);
    expect(run(flip(game), 2).style).toBe(points.crash);
  });
});

describe("the monster", () => {
  const near = (isFast: boolean) => {
    const game = steerTo(empty(), 0);
    const down = {
      ...game.skier,
      y: MONSTER_AT - 10,
      speed: isFast ? 390 : 240,
    };
    return run({ ...game, isFast, skier: down }, 14);
  };

  it("comes after 2000 meters and eats who is slow", () => {
    const game = near(false);
    expect(game.phase).toBe("eaten");
    expect(distanceOf(game)).toBeGreaterThanOrEqual(2000);
    // Nothing helps any more.
    expect(turn(game, 1)).toBe(game);
  });

  it("loses who is fast", () => {
    const game = near(true);
    expect(game.phase).toBe("skiing");
    expect(game.monster).toBeNull();
  });
});
