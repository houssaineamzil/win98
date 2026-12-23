import {
  type Cell,
  type Direction,
  isSameCell,
  move,
  opposite,
} from "@/shared/direction";

export const COLUMNS = 20;
export const ROWS = 15;
/** More turns than this ahead of the snake are forgotten. */
const MOST_TURNS = 3;

export type Speed = "slow" | "normal" | "fast";

interface Pace {
  /** Milliseconds for one step at the start. */
  readonly step: number;
  readonly points: number;
}

const paces: Record<Speed, Pace> = {
  slow: { step: 170, points: 5 },
  normal: { step: 120, points: 10 },
  fast: { step: 75, points: 20 },
};

export interface Rules {
  readonly speed: Speed;
  /** Without walls, the snake comes back on the other side. */
  readonly hasWalls: boolean;
}

export interface Game extends Rules {
  readonly phase: "ready" | "playing" | "lost" | "won";
  /** The head first. */
  readonly body: readonly [Cell, ...Cell[]];
  readonly direction: Direction;
  /** Typed, but not made yet. */
  readonly turns: readonly Direction[];
  /** `null` when the snake fills everything. */
  readonly apple: Cell | null;
  readonly eaten: number;
  readonly score: number;
}

const placeApple = (
  body: readonly Cell[],
  random: () => number,
): Cell | null => {
  const free: Cell[] = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLUMNS; x += 1) {
      const cell = { x, y };
      if (!body.some((part) => isSameCell(part, cell))) free.push(cell);
    }
  }
  return free[Math.floor(random() * free.length)] ?? null;
};

export const newGame = (rules: Rules, random: () => number): Game => {
  const y = Math.floor(ROWS / 2);
  const body = [
    { x: 6, y },
    { x: 5, y },
    { x: 4, y },
  ] as const;
  return {
    ...rules,
    phase: "ready",
    body: [...body],
    direction: "right",
    turns: [],
    apple: placeApple(body, random),
    eaten: 0,
    score: 0,
  };
};

export const isOver = ({ phase }: Game): boolean =>
  phase === "lost" || phase === "won";

/** Turns the snake at its next step. The first turn starts the game. */
export const turn = (game: Game, direction: Direction): Game => {
  if (isOver(game)) return game;
  const last = game.turns.at(-1) ?? game.direction;
  // It can't turn back into itself.
  const isUseless = direction === last || direction === opposite(last);
  const turns =
    isUseless || game.turns.length >= MOST_TURNS
      ? game.turns
      : [...game.turns, direction];
  return { ...game, phase: "playing", turns };
};

const wrap = ({ x, y }: Cell): Cell => ({
  x: (x + COLUMNS) % COLUMNS,
  y: (y + ROWS) % ROWS,
});

export const step = (game: Game, random: () => number): Game => {
  if (game.phase !== "playing") return game;
  const [direction = game.direction, ...turns] = game.turns;
  const ahead = move(game.body[0], direction);
  const head = wrap(ahead);
  const moved = { ...game, direction, turns };
  if (game.hasWalls && !isSameCell(head, ahead)) {
    return { ...moved, phase: "lost" };
  }

  const isEating = game.apple !== null && isSameCell(head, game.apple);
  // The tail moves away, unless the snake grows.
  const rest = isEating ? game.body : game.body.slice(0, -1);
  if (rest.some((part) => isSameCell(part, head))) {
    return { ...moved, phase: "lost" };
  }
  const body: Game["body"] = [head, ...rest];
  if (!isEating) return { ...moved, body };

  const apple = placeApple(body, random);
  return {
    ...moved,
    body,
    apple,
    phase: apple ? "playing" : "won",
    eaten: game.eaten + 1,
    score: game.score + paces[game.speed].points,
  };
};

/** Milliseconds until the next step: shorter with every apple. */
export const stepTime = ({ speed, eaten }: Game): number =>
  paces[speed].step * Math.max(0.6, 1 - eaten / 100);
