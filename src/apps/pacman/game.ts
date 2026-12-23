import { type Direction, move, opposite } from "@/shared/direction";
import { frighten, type Ghost, moveGhost, newGhosts } from "./ghosts";
import { FRUIT, isOpen, keyOf, pellets, powerPellets, START } from "./maze";
import { advance, type Mover, positionOf, turnAround } from "./mover";

export type Sound =
  | "start"
  | "pellet"
  | "power"
  | "ghost"
  | "fruit"
  | "life"
  | "death"
  | "cleared";

export interface Game {
  /** `ready` waits for a key, `starting` only for a moment. */
  readonly phase:
    | "ready"
    | "starting"
    | "playing"
    | "dying"
    | "cleared"
    | "over";
  /** Milliseconds in this phase. */
  readonly time: number;
  readonly level: number;
  readonly lives: number;
  readonly score: number;
  readonly pellets: ReadonlySet<number>;
  readonly powerPellets: ReadonlySet<number>;
  readonly pacman: Mover;
  /** Where the person wants to go, as soon as there is a way. */
  readonly wanted: Direction;
  readonly ghosts: readonly Ghost[];
  /** Milliseconds that the ghosts are still afraid. */
  readonly fright: number;
  /** Ghosts eaten with this power pellet. */
  readonly combo: number;
  /** Milliseconds of hunting, which decide when the ghosts take a break. */
  readonly hunted: number;
  /** Milliseconds that the fruit stays. */
  readonly fruit: number;
  /** What was heard in the last step. */
  readonly sounds: readonly Sound[];
}

export const DYING = 1500;
export const CLEARED = 1800;
const STARTING = 1600;
const EXTRA_LIFE = 10_000;
const FRUIT_STAYS = 9000;
/** The fruit comes when this many pellets are gone. */
const FRUIT_AFTER: readonly number[] = [50, 110];
const TOUCHING = 0.6;
/** Turns of hunting and leaving alone. After the last one they always hunt. */
const breaks: readonly (readonly [until: number, isScattering: boolean])[] = [
  [7000, true],
  [27_000, false],
  [34_000, true],
  [54_000, false],
  [59_000, true],
];

const places = () => ({
  pacman: { cell: START, direction: "left", progress: 0 } satisfies Mover,
  wanted: "left" as const,
  ghosts: newGhosts(),
  fright: 0,
  combo: 0,
  hunted: 0,
  fruit: 0,
});

export const newGame = (): Game => ({
  ...places(),
  phase: "ready",
  time: 0,
  level: 1,
  lives: 3,
  score: 0,
  pellets,
  powerPellets,
  sounds: [],
});

/** Points the way. The first time, it starts the game. */
export const steer = (game: Game, wanted: Direction): Game => {
  if (game.phase === "over") return game;
  if (game.phase === "ready") {
    return { ...game, wanted, phase: "starting", time: 0, sounds: ["start"] };
  }
  return { ...game, wanted };
};

const speedsOf = (level: number) => {
  const normal = Math.min(5.4 + level * 0.3, 7.4);
  return {
    pacman: Math.min(6.6 + level * 0.15, 7.6),
    ghosts: { normal, frightened: normal * 0.55, eaten: 14 },
  };
};

/** They get used to it. */
export const frightTime = (level: number): number =>
  Math.max(2000, 7500 - level * 750);

export const fruitPoints = (level: number): number => Math.min(level, 10) * 100;

const without = (all: ReadonlySet<number>, key: number) => {
  const rest = new Set(all);
  rest.delete(key);
  return rest;
};

const withPoints = (game: Game, points: number, sound: Sound): Game => {
  const score = game.score + points;
  const isExtra = game.score < EXTRA_LIFE && score >= EXTRA_LIFE;
  return {
    ...game,
    score,
    lives: game.lives + (isExtra ? 1 : 0),
    sounds: [...game.sounds, sound, ...(isExtra ? (["life"] as const) : [])],
  };
};

/** Eats what lies in one cell. */
const eatAt = (game: Game, key: number): Game => {
  if (game.pellets.has(key)) {
    const left = without(game.pellets, key);
    const eaten = pellets.size - left.size;
    return {
      ...withPoints(game, 10, "pellet"),
      pellets: left,
      fruit: FRUIT_AFTER.includes(eaten) ? FRUIT_STAYS : game.fruit,
    };
  }
  if (game.powerPellets.has(key)) {
    return {
      ...withPoints(game, 50, "power"),
      powerPellets: without(game.powerPellets, key),
      ghosts: game.ghosts.map(frighten),
      fright: frightTime(game.level),
      combo: 0,
    };
  }
  if (game.fruit > 0 && key === keyOf(FRUIT)) {
    return {
      ...withPoints(game, fruitPoints(game.level), "fruit"),
      fruit: 0,
    };
  }
  return game;
};

const movePacman = (game: Game, seconds: number): Game => {
  const { wanted } = game;
  const from =
    wanted === opposite(game.pacman.direction)
      ? turnAround(game.pacman)
      : game.pacman;
  const { mover, reached } = advance(
    from,
    speedsOf(game.level).pacman * seconds,
    (cell, direction) =>
      [wanted, direction].find((way) => isOpen(move(cell, way))) ?? null,
  );
  return reached.map(keyOf).reduce(eatAt, { ...game, pacman: mover });
};

const isScattering = (hunted: number): boolean =>
  breaks.find(([until]) => hunted < until)?.[1] ?? false;

const moveGhosts = (
  game: Game,
  seconds: number,
  random: () => number,
): Game => {
  const chaser = game.ghosts.find(({ name }) => name === "chaser");
  const hunt = {
    pacman: game.pacman,
    chaser: chaser?.mover.cell ?? game.pacman.cell,
    isScattering: isScattering(game.hunted),
  };
  const speeds = speedsOf(game.level).ghosts;
  return {
    ...game,
    ghosts: game.ghosts.map((ghost) =>
      moveGhost(ghost, seconds, speeds, hunt, random),
    ),
  };
};

const meetGhosts = (game: Game): Game => {
  const here = positionOf(game.pacman);
  let now = game;
  for (const ghost of game.ghosts) {
    const there = positionOf(ghost.mover);
    const distance = Math.hypot(here.x - there.x, here.y - there.y);
    if (distance >= TOUCHING || ghost.state === "eaten") continue;
    if (!ghost.isFrightened) {
      const sounds: readonly Sound[] = [...now.sounds, "death"];
      return { ...now, phase: "dying", time: 0, sounds };
    }
    now = {
      ...withPoints(now, 200 * 2 ** now.combo, "ghost"),
      combo: now.combo + 1,
      ghosts: now.ghosts.map((other) =>
        other.name === ghost.name
          ? { ...other, state: "eaten", isFrightened: false }
          : other,
      ),
    };
  }
  return now;
};

const passTime = (game: Game, elapsed: number): Game => {
  const fright = Math.max(0, game.fright - elapsed);
  const isCalmAgain = game.fright > 0 && fright === 0;
  return {
    ...game,
    fright,
    hunted: game.hunted + (game.fright > 0 ? 0 : elapsed),
    fruit: Math.max(0, game.fruit - elapsed),
    ghosts: isCalmAgain
      ? game.ghosts.map((ghost) => ({ ...ghost, isFrightened: false }))
      : game.ghosts,
  };
};

const play = (game: Game, elapsed: number, random: () => number): Game => {
  const seconds = elapsed / 1000;
  const moved = moveGhosts(
    movePacman(passTime(game, elapsed), seconds),
    seconds,
    random,
  );
  const met = meetGhosts(moved);
  const isCleared = met.pellets.size + met.powerPellets.size === 0;
  return met.phase === "playing" && isCleared
    ? { ...met, phase: "cleared", time: 0, sounds: [...met.sounds, "cleared"] }
    : met;
};

/** Moves everything by a few milliseconds. */
export const step = (
  before: Game,
  elapsed: number,
  random: () => number,
): Game => {
  const game: Game = {
    ...before,
    time: before.time + elapsed,
    sounds: [],
  };
  switch (game.phase) {
    case "ready":
    case "over":
      return before.sounds.length > 0 ? { ...before, sounds: [] } : before;
    case "starting":
      return game.time < STARTING
        ? game
        : { ...game, phase: "playing", time: 0 };
    case "playing":
      return play(game, elapsed, random);
    case "dying": {
      if (game.time < DYING) return game;
      const lives = game.lives - 1;
      return lives === 0
        ? { ...game, lives, phase: "over", time: 0 }
        : { ...game, ...places(), lives, phase: "starting", time: 0 };
    }
    case "cleared":
      return game.time < CLEARED
        ? game
        : {
            ...game,
            ...places(),
            pellets,
            powerPellets,
            level: game.level + 1,
            phase: "starting",
            time: 0,
          };
  }
};
