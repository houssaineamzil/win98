import type { Point } from "@/shared/geometry";

export type ObstacleKind =
  "tree" | "bigTree" | "deadTree" | "rock" | "stump" | "bump" | "ramp";

export interface Obstacle extends Point {
  readonly id: string;
  readonly kind: ObstacleKind;
}

/** The slope is made of square pieces, each with its own things on it. */
const PIECE = 320;
const THINGS = 5;
/** Nothing stands around the start. */
const CLEARING = 130;
/** So that nothing grows on a ramp. */
const APART = 60;
const MOST_PIECES = 200;

/** How common each kind is, out of 100. */
const kinds: readonly (readonly [ObstacleKind, number])[] = [
  ["tree", 42],
  ["bigTree", 12],
  ["deadTree", 8],
  ["rock", 11],
  ["stump", 7],
  ["bump", 13],
  ["ramp", 7],
];

/** Always the same numbers for the same seed (mulberry32). */
const randomFrom = (seed: number) => {
  let state = seed;
  return (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

const chooseKind = (random: () => number): ObstacleKind => {
  let rest = random() * 100;
  for (const [kind, share] of kinds) {
    rest -= share;
    if (rest < 0) return kind;
  }
  return "tree";
};

const createPiece = (
  seed: number,
  column: number,
  row: number,
): readonly Obstacle[] => {
  const random = randomFrom(
    seed ^ Math.imul(column, 73856093) ^ Math.imul(row, 19349663),
  );
  const things: Obstacle[] = [];
  for (let index = 0; index < THINGS; index += 1) {
    const thing: Obstacle = {
      id: `${column},${row},${index}`,
      kind: chooseKind(random),
      x: Math.round((column + random()) * PIECE),
      y: Math.round((row + random()) * PIECE),
    };
    const isFree = things.every(
      ({ x, y }) => Math.hypot(x - thing.x, y - thing.y) > APART,
    );
    if (isFree && Math.hypot(thing.x, thing.y) > CLEARING) things.push(thing);
  }
  return things;
};

export interface Area {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export type Slope = (area: Area) => readonly Obstacle[];

/** An endless slope: going back, everything is still where it was. */
export const createSlope = (seed: number): Slope => {
  const pieces = new Map<string, readonly Obstacle[]>();
  const pieceAt = (column: number, row: number) => {
    const key = `${column},${row}`;
    const known = pieces.get(key);
    if (known) return known;
    // They can always be made again.
    if (pieces.size >= MOST_PIECES) pieces.clear();
    const piece = createPiece(seed, column, row);
    pieces.set(key, piece);
    return piece;
  };
  return ({ left, top, right, bottom }) => {
    const found: Obstacle[] = [];
    // Nobody starts below trees: there is nothing above the start.
    const firstRow = Math.max(0, Math.floor(top / PIECE));
    for (let row = firstRow; row * PIECE <= bottom; row += 1) {
      for (
        let column = Math.floor(left / PIECE);
        column * PIECE <= right;
        column += 1
      ) {
        found.push(...pieceAt(column, row));
      }
    }
    return found;
  };
};
