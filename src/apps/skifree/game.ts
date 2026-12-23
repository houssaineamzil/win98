import { clamp, type Point } from "@/shared/geometry";
import {
  createSlope,
  type Obstacle,
  type ObstacleKind,
  type Slope,
} from "./slope";

export const PIXELS_PER_METER = 12;
/** Where the monster lives. */
export const MONSTER_AT = 2000 * PIXELS_PER_METER;

/** 0 is straight down, 3 is standing still, facing right. */
export type Heading = -3 | -2 | -1 | 0 | 1 | 2 | 3;

const SPEED = 240;
const FAST_SPEED = 390;
const SPEEDING_UP = 170;
const SLOWING_DOWN = 420;
const GRAVITY = 260;
/** One turn in the air, in seconds. */
const FLIP = 0.55;
const LYING = 1.1;
const LONGEST_STEP = 1 / 60;
const SIDE_STEP = 9;

const MONSTER_SPEED = 325;
const MONSTER_START = 420;
/** Then it gives up, until this much further down. */
const MONSTER_LOSES = 700;
const MONSTER_RETURNS = 250 * PIXELS_PER_METER;

const BOARDER_SPEED = 200;
const MOST_BOARDERS = 3;
const BOARDERS_PER_SECOND = 0.25;
const OUT_OF_SIGHT = 420;

export const points = { flip: 50, landing: 10, crash: -32 } as const;

export interface Skier extends Point {
  readonly heading: Heading;
  readonly speed: number;
  /** Above the snow, and how fast that grows. */
  readonly height: number;
  readonly lift: number;
  /** From 0 to 1 while turning over in the air, otherwise `null`. */
  readonly flip: number | null;
  /** Seconds left in the snow after a crash. */
  readonly lying: number;
}

export interface Boarder extends Point {
  readonly id: number;
  readonly direction: -1 | 1;
}

export interface Monster extends Point {
  /** Seconds since it came. */
  readonly age: number;
}

/** Where the skis were, and whether they touched the snow since the last one. */
export interface TrailPoint extends Point {
  readonly isJoined: boolean;
}
const TRAIL_STEP = 6;
const LONGEST_TRAIL = 60;

export interface Game {
  readonly slope: Slope;
  readonly phase: "ready" | "skiing" | "eaten";
  readonly skier: Skier;
  readonly isFast: boolean;
  readonly boarders: readonly Boarder[];
  readonly lastBoarder: number;
  readonly monster: Monster | null;
  readonly monsterAt: number;
  /** What the skier hit or used last, so it doesn't count twice. */
  readonly touched: string | null;
  readonly trail: readonly TrailPoint[];
  readonly time: number;
  readonly style: number;
}

export const newGame = (seed: number): Game => ({
  slope: createSlope(seed),
  phase: "ready",
  skier: {
    x: 0,
    y: 0,
    heading: 3,
    speed: 0,
    height: 0,
    lift: 0,
    flip: null,
    lying: 0,
  },
  isFast: false,
  boarders: [],
  lastBoarder: 0,
  monster: null,
  monsterAt: MONSTER_AT,
  touched: null,
  trail: [],
  time: 0,
  style: 0,
});

export const distanceOf = ({ skier }: Game): number =>
  Math.max(0, Math.floor(skier.y / PIXELS_PER_METER));

export const speedOf = ({ skier }: Game): number =>
  Math.round(skier.speed / PIXELS_PER_METER);

const isInAir = ({ height, lift }: Skier) => height > 0 || lift > 0;

const change = (game: Game, skier: Partial<Skier>): Game => ({
  ...game,
  phase: "skiing",
  skier: { ...game.skier, ...skier },
});

/** Whether the skier listens at all right now. */
const canSteer = ({ phase, skier }: Game) =>
  phase !== "eaten" && skier.lying === 0;

export const steerTo = (game: Game, heading: Heading): Game =>
  canSteer(game) && !isInAir(game.skier) ? change(game, { heading }) : game;

const headings: readonly Heading[] = [-3, -2, -1, 0, 1, 2, 3];

/** One step to the left or right. Standing still, it's a step aside. */
export const turn = (game: Game, by: -1 | 1): Game => {
  const { heading, x, speed } = game.skier;
  if (!canSteer(game) || isInAir(game.skier)) return game;
  if (heading === by * 3) {
    return speed > 0 ? game : change(game, { x: x + by * SIDE_STEP });
  }
  const next = headings[headings.indexOf(heading) + by];
  return next === undefined ? game : change(game, { heading: next });
};

/** Skis towards a point beside the skier, for the mouse. */
export const headingTo = ({ x, y }: Point): Heading => {
  if (y <= 0) return x < 0 ? -3 : 3;
  const steps = Math.round(Math.atan2(x, y) / (Math.PI / 6));
  return headings[clamp(steps, -3, 3) + 3] ?? 0;
};

export const jump = (game: Game): Game => {
  if (!canSteer(game) || isInAir(game.skier) || game.skier.speed < 40) {
    return game;
  }
  return change(game, { lift: 95 });
};

export const flip = (game: Game): Game =>
  canSteer(game) && isInAir(game.skier) && game.skier.flip === null
    ? change(game, { flip: 0 })
    : game;

export const toggleFast = (game: Game): Game => ({
  ...game,
  isFast: !game.isFast,
});

interface Shape {
  /** Half as wide as what it stands on. */
  readonly reach: number;
  /** Jumping higher than this goes over it. */
  readonly height: number;
}

const shapes: Record<ObstacleKind, Shape> = {
  tree: { reach: 11, height: 34 },
  bigTree: { reach: 13, height: 60 },
  deadTree: { reach: 9, height: 30 },
  rock: { reach: 13, height: 8 },
  stump: { reach: 9, height: 7 },
  bump: { reach: 15, height: 1 },
  ramp: { reach: 18, height: 6 },
};
const SKIER_REACH = 7;
const DEPTH = 7;

const isTouching = (skier: Skier, other: Point, reach: number) =>
  Math.abs(skier.x - other.x) < reach + SKIER_REACH &&
  Math.abs(skier.y - other.y) < DEPTH;

const crash = (game: Game, touched: string): Game => ({
  ...game,
  touched,
  style: game.style + points.crash,
  skier: {
    ...game.skier,
    speed: 0,
    height: 0,
    lift: 0,
    flip: null,
    lying: LYING,
  },
});

const meet = (game: Game, { id, kind }: Obstacle): Game => {
  const { skier } = game;
  if (kind === "bump") {
    return {
      ...game,
      touched: id,
      skier: { ...skier, speed: skier.speed * 0.6 },
    };
  }
  if (kind === "ramp") {
    // Rolling onto it slowly isn't a jump.
    if (skier.speed < 60) return { ...game, touched: id };
    return {
      ...game,
      touched: id,
      skier: { ...skier, height: 1, lift: 110 + skier.speed * 0.35 },
    };
  }
  return crash(game, id);
};

const moveSkier = (game: Game, elapsed: number): Game => {
  const { skier } = game;
  if (skier.lying > 0) {
    const lying = Math.max(0, skier.lying - elapsed);
    // Gets up standing across the slope, as at the start.
    return { ...game, skier: { ...skier, lying, heading: 3 } };
  }
  const isFlying = isInAir(skier);
  const angle = (skier.heading * Math.PI) / 6;
  const wanted =
    Math.abs(skier.heading) === 3
      ? 0
      : (game.isFast ? FAST_SPEED : SPEED) * (0.45 + 0.55 * Math.cos(angle));
  const speed = isFlying
    ? skier.speed
    : skier.speed < wanted
      ? Math.min(wanted, skier.speed + SPEEDING_UP * elapsed)
      : Math.max(wanted, skier.speed - SLOWING_DOWN * elapsed);
  const moved: Skier = {
    ...skier,
    speed,
    x: skier.x + Math.sin(angle) * speed * elapsed,
    y: skier.y + Math.cos(angle) * speed * elapsed,
  };
  if (!isFlying) return { ...game, skier: moved };

  const lift = skier.lift - GRAVITY * elapsed;
  const height = skier.height + lift * elapsed;
  const turned = skier.flip === null ? null : skier.flip + elapsed / FLIP;
  const hasFlipped = turned !== null && turned >= 1;
  const next: Game = {
    ...game,
    style: game.style + (hasFlipped ? points.flip : 0),
    skier: { ...moved, lift, height, flip: hasFlipped ? null : turned },
  };
  if (height > 0) return next;
  // Head first into the snow.
  if (next.skier.flip !== null) return crash(next, "snow");
  return {
    ...next,
    // Only a real jump is worth something.
    style: next.style + (lift < -100 ? points.landing : 0),
    skier: { ...next.skier, height: 0, lift: 0 },
  };
};

const NEAR = 40;

const meetObstacles = (game: Game): Game => {
  const { skier, touched } = game;
  if (skier.lying > 0) return game;
  const near = game.slope({
    left: skier.x - NEAR,
    right: skier.x + NEAR,
    top: skier.y - NEAR,
    bottom: skier.y + NEAR,
  });
  const hit = near.find((obstacle) => {
    const { reach, height } = shapes[obstacle.kind];
    return (
      obstacle.id !== touched &&
      skier.height < height &&
      isTouching(skier, obstacle, reach)
    );
  });
  if (hit) return meet(game, hit);
  const boarder = game.boarders.find(
    ({ id, ...at }) =>
      `boarder-${id}` !== touched &&
      skier.height < 20 &&
      isTouching(skier, at, 7),
  );
  return boarder ? crash(game, `boarder-${boarder.id}`) : game;
};

const moveBoarders = (
  game: Game,
  elapsed: number,
  random: () => number,
): Game => {
  const { skier } = game;
  const boarders = game.boarders
    .map((boarder) => ({
      ...boarder,
      x: boarder.x + boarder.direction * 70 * elapsed,
      y: boarder.y + BOARDER_SPEED * elapsed,
      direction:
        random() < 1.2 * elapsed
          ? boarder.direction === 1
            ? (-1 as const)
            : (1 as const)
          : boarder.direction,
    }))
    .filter(
      ({ x, y }) =>
        Math.abs(x - skier.x) < OUT_OF_SIGHT * 1.5 &&
        Math.abs(y - skier.y) < OUT_OF_SIGHT * 1.2,
    );
  const isComing =
    skier.y > 200 &&
    boarders.length < MOST_BOARDERS &&
    random() < BOARDERS_PER_SECOND * elapsed;
  if (!isComing) return { ...game, boarders };
  const id = game.lastBoarder + 1;
  // Faster people come from below, slower ones are overtaken by them.
  const isBehind = skier.speed < BOARDER_SPEED;
  return {
    ...game,
    lastBoarder: id,
    boarders: [
      ...boarders,
      {
        id,
        direction: random() < 0.5 ? -1 : 1,
        x: skier.x + (random() - 0.5) * OUT_OF_SIGHT * 1.4,
        y: skier.y + (isBehind ? -OUT_OF_SIGHT * 0.6 : OUT_OF_SIGHT),
      },
    ],
  };
};

const moveMonster = (game: Game, elapsed: number): Game => {
  const { monster, skier } = game;
  if (!monster) {
    if (skier.y < game.monsterAt) return game;
    return {
      ...game,
      monster: { x: skier.x + MONSTER_START, y: skier.y - 60, age: 0 },
    };
  }
  const x = skier.x - monster.x;
  const y = skier.y - monster.y;
  const away = Math.hypot(x, y);
  if (away > MONSTER_LOSES) {
    return { ...game, monster: null, monsterAt: skier.y + MONSTER_RETURNS };
  }
  const step = MONSTER_SPEED * elapsed;
  if (away <= step + 10) {
    return {
      ...game,
      phase: "eaten",
      monster: { x: skier.x, y: skier.y, age: 0 },
    };
  }
  return {
    ...game,
    monster: {
      x: monster.x + (x / away) * step,
      y: monster.y + (y / away) * step,
      age: monster.age + elapsed,
    },
  };
};

const leaveTrail = (game: Game): Game => {
  const { trail, skier } = game;
  const last = trail.at(-1);
  const isNear =
    last && Math.hypot(last.x - skier.x, last.y - skier.y) < TRAIL_STEP;
  if (isNear) return game;
  const point = { x: skier.x, y: skier.y, isJoined: !isInAir(skier) };
  return { ...game, trail: [...trail.slice(1 - LONGEST_TRAIL), point] };
};

const step = (game: Game, elapsed: number, random: () => number): Game => {
  if (game.phase !== "skiing") return game;
  const moved = leaveTrail(
    moveSkier({ ...game, time: game.time + elapsed }, elapsed),
  );
  return moveMonster(
    moveBoarders(meetObstacles(moved), elapsed, random),
    elapsed,
  );
};

/** Lets `seconds` go by. In small steps, so nobody skis through a tree. */
export const pass = (
  game: Game,
  seconds: number,
  random: () => number,
): Game => {
  const steps = Math.max(1, Math.ceil(seconds / LONGEST_STEP));
  let next = game;
  for (let index = 0; index < steps; index += 1) {
    next = step(next, seconds / steps, random);
  }
  // The monster only eats: afterwards it enjoys itself.
  return next.phase === "eaten" && next.monster
    ? {
        ...next,
        monster: { ...next.monster, age: next.monster.age + seconds },
      }
    : next;
};
