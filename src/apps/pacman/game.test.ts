import { describe, expect, it } from "vitest";
import { move } from "@/shared/direction";
import {
  CLEARED,
  DYING,
  frightTime,
  type Game,
  newGame,
  steer,
  step,
} from "./game";
import { newGhosts, targetOf } from "./ghosts";
import {
  COLUMNS,
  cellOf,
  EXIT,
  FRUIT,
  HOME,
  isOpen,
  keyOf,
  openCells,
  pellets,
  powerPellets,
  ROWS,
  START,
  wayHome,
  waysOn,
  wrap,
} from "./maze";
import { advance, positionOf, turnAround } from "./mover";

const FRAME = 1000 / 60;
const half = () => 0.5;
const playing = (changes: Partial<Game> = {}): Game => ({
  ...newGame(),
  phase: "playing",
  ...changes,
});
const run = (game: Game, milliseconds: number): Game => {
  let now = game;
  for (let time = 0; time < milliseconds; time += FRAME) {
    now = step(now, FRAME, half);
  }
  return now;
};
const alone = { ghosts: [] };

describe("the maze", () => {
  it("is closed, except for the tunnel", () => {
    const edge = openCells.filter(
      ({ x, y }) => x === 0 || y === 0 || x === COLUMNS - 1 || y === ROWS - 1,
    );
    expect(edge).toEqual([
      { x: 0, y: 9 },
      { x: COLUMNS - 1, y: 9 },
    ]);
  });

  it("has no dead ends, and everything can be reached", () => {
    for (const cell of openCells) {
      expect(waysOn(cell, "up").length, JSON.stringify(cell)).toBeGreaterThan(
        0,
      );
      expect(waysOn(cell, "down").length).toBeGreaterThan(0);
    }
    const reached = new Set([keyOf(START)]);
    const queue = [START];
    for (const cell of queue) {
      for (const way of ["up", "down", "left", "right"] as const) {
        const next = wrap(move(cell, way));
        if (!isOpen(next) || reached.has(keyOf(next))) continue;
        reached.add(keyOf(next));
        queue.push(next);
      }
    }
    for (const key of [...pellets, ...powerPellets, keyOf(FRUIT), keyOf(EXIT)])
      expect(reached).toContain(key);
    expect(powerPellets.size).toBe(4);
  });

  it("knows the way home from everywhere", () => {
    for (const start of openCells) {
      const { mover } = advance(
        { cell: start, direction: "up", progress: 0 },
        100,
        wayHome,
      );
      expect(mover.cell).toEqual(HOME);
    }
  });
});

describe("moving", () => {
  const mover = { cell: { x: 3, y: 1 }, direction: "right", progress: 0.25 };
  it("turns around on the spot", () => {
    const from = { ...mover, direction: "right" } as const;
    expect(positionOf(turnAround(from))).toEqual(positionOf(from));
    expect(turnAround(from).direction).toBe("left");
  });

  it("goes through the tunnel", () => {
    const { mover: other } = advance(
      { cell: { x: 0, y: 9 }, direction: "left", progress: 0 },
      1,
      () => "left",
    );
    expect(other.cell).toEqual({ x: COLUMNS - 1, y: 9 });
  });
});

describe("Pac-Man", () => {
  it("waits for a key, then a moment", () => {
    const game = newGame();
    expect(step(game, FRAME, half)).toBe(game);
    const started = steer(game, "right");
    expect(started.phase).toBe("starting");
    expect(run(started, 1700).phase).toBe("playing");
  });

  it("eats, and stops at a wall", () => {
    const game = run(playing({ ...alone, wanted: "left" }), 3000);
    // From the start to the wall: five pellets, and the way was over.
    expect(game.pacman.cell).toEqual({ x: 4, y: 15 });
    expect(game.score).toBe(50);
    expect(game.pellets.size).toBe(pellets.size - 5);
  });

  it("turns at the next corner when a key comes early", () => {
    const early = run(playing({ ...alone, wanted: "left" }), 50);
    const game = run(steer(early, "up"), 400);
    expect(game.pacman.cell.x).toBe(8);
    expect(game.pacman.cell.y).toBeLessThan(15);
  });

  const beside = (changes: Partial<ReturnType<typeof newGhosts>[number]>) =>
    newGhosts()
      .slice(0, 1)
      .map((ghost) => ({
        ...ghost,
        mover: { cell: START, direction: "left", progress: 0 } as const,
        ...changes,
      }));

  it("loses a life to a ghost, and the game with the last one", () => {
    const caught = step(playing({ ghosts: beside({}) }), FRAME, half);
    expect(caught).toMatchObject({ phase: "dying", sounds: ["death"] });
    const again = run(caught, DYING + FRAME);
    expect(again).toMatchObject({ phase: "starting", lives: 2 });
    expect(again.pacman.cell).toEqual(START);
    expect(run({ ...caught, lives: 1 }, DYING + FRAME)).toMatchObject({
      phase: "over",
      lives: 0,
    });
  });

  it("eats frightened ghosts, for more points each time", () => {
    const ghosts = beside({ isFrightened: true });
    const game = step(playing({ ghosts, fright: 5000 }), FRAME, half);
    expect(game).toMatchObject({ score: 200, combo: 1, phase: "playing" });
    expect(game.ghosts[0]?.state).toBe("eaten");
    const second = step({ ...game, ghosts, combo: 1 }, FRAME, half);
    expect(second.score).toBe(600);
  });

  it("frightens the ghosts with a power pellet, for a while", () => {
    const [power = 0] = powerPellets;
    const cell = cellOf(power);
    const game = run(
      playing({
        pacman: {
          cell: { ...cell, y: cell.y + 1 },
          direction: "up",
          progress: 0.9,
        },
        wanted: "up",
      }),
      40,
    );
    expect(game.score).toBe(50);
    expect(game.ghosts.every((ghost) => ghost.isFrightened)).toBe(true);
    const calm = run({ ...game, lives: 9 }, frightTime(1) + 50);
    expect(calm.ghosts.some((ghost) => ghost.isFrightened)).toBe(false);
  });

  it("goes to the next level when everything is eaten", () => {
    const last = new Set([keyOf({ x: 8, y: 15 })]);
    const nothing = new Set<number>();
    const game = run(
      playing({ ...alone, pellets: last, powerPellets: nothing }),
      300,
    );
    expect(game.phase).toBe("cleared");
    const next = run(game, CLEARED);
    expect(next).toMatchObject({ level: 2, phase: "starting", score: 10 });
    expect(next.pellets.size).toBe(pellets.size);
  });

  it("gets one extra life at 10,000 points", () => {
    const game = run(playing({ ...alone, score: 9990 }), 300);
    expect(game.score).toBeGreaterThanOrEqual(10_000);
    expect(game.lives).toBe(4);
  });
});

describe("the ghosts", () => {
  it("all come out of the house, and stay in the maze", () => {
    let game = playing({ lives: 1000 });
    const outside = new Set<string>();
    for (let time = 0; time < 60_000; time += FRAME) {
      game = step({ ...game, phase: "playing" }, FRAME, Math.random);
      for (const { name, state, mover } of game.ghosts) {
        if (state !== "roaming") continue;
        outside.add(name);
        expect(isOpen(mover.cell)).toBe(true);
      }
    }
    expect(outside.size).toBe(4);
  });

  it("hunt in their own way", () => {
    const pacman = {
      cell: { x: 8, y: 13 },
      direction: "left",
      progress: 0,
    } as const;
    const hunt = { pacman, chaser: { x: 10, y: 13 }, isScattering: false };
    const mover = { ...pacman, cell: { x: 1, y: 1 } };
    const target = (name: "chaser" | "ambusher" | "flanker" | "shy") =>
      targetOf({ name, mover }, hunt);
    expect(target("chaser")).toEqual({ x: 8, y: 13 });
    expect(target("ambusher")).toEqual({ x: 4, y: 13 });
    expect(target("flanker")).toEqual({ x: 2, y: 13 });
    expect(target("shy")).toEqual({ x: 8, y: 13 });
    const near = { name: "shy", mover: pacman } as const;
    expect(targetOf(near, hunt)).toEqual({ x: 1, y: ROWS - 1 });
  });
});
