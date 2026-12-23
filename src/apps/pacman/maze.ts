import {
  type Cell,
  type Direction,
  directions,
  move,
  opposite,
} from "@/shared/direction";

/**
 * Our own maze, without the right half, which mirrors the left one.
 * `#` wall, `.` pellet, `o` power pellet, `-` door, `G` inside the house.
 */
const half = [
  "##########",
  "#........#",
  "#o##.###.#",
  "#.........",
  "#.##.#.###",
  "#....#...#",
  "####.###.#",
  "####.#    ",
  "####.# ##-",
  "    .  #GG",
  "####.# ###",
  "####.#    ",
  "####.# ###",
  "#........#",
  "#.##.###.#",
  "#o.#......",
  "##.#.#.###",
  "#....#...#",
  "#.######.#",
  "#.........",
  "##########",
];

const rows = half.map((row) => row + [...row.slice(0, -1)].reverse().join(""));

export const COLUMNS = 19;
export const ROWS = rows.length;

export const START: Cell = { x: 9, y: 15 };
/** Above the door, where ghosts come out. */
export const EXIT: Cell = { x: 9, y: 7 };
export const HOME: Cell = { x: 9, y: 9 };
export const FRUIT: Cell = { x: 9, y: 11 };

/** The tunnel leaves on one side and comes back on the other. */
export const wrap = ({ x, y }: Cell): Cell => ({
  x: (x + COLUMNS) % COLUMNS,
  y,
});

export const at = (cell: Cell): string => {
  const { x, y } = wrap(cell);
  return rows[y]?.[x] ?? "#";
};

export const keyOf = ({ x, y }: Cell): number => y * COLUMNS + x;

export const isWall = (cell: Cell): boolean => at(cell) === "#";
/** Where Pac-Man, and ghosts that are out, can go. */
export const isOpen = (cell: Cell): boolean => !"#-G".includes(at(cell));

const cells: readonly Cell[] = rows.flatMap((row, y) =>
  [...row].map((_, x) => ({ x, y })),
);
export const openCells = cells.filter(isOpen);
export const walls = cells.filter(isWall);
export const doors = cells.filter((cell) => at(cell) === "-");

const holding = (sign: string): ReadonlySet<number> =>
  new Set(cells.filter((cell) => at(cell) === sign).map(keyOf));
export const pellets = holding(".");
export const powerPellets = holding("o");

export const cellOf = (key: number): Cell => ({
  x: key % COLUMNS,
  y: Math.floor(key / COLUMNS),
});

/** How many steps every cell is away from `target`, also through the door. */
const distancesTo = (target: Cell): ReadonlyMap<number, number> => {
  const distances = new Map([[keyOf(target), 0]]);
  const queue = [target];
  for (const cell of queue) {
    const distance = distances.get(keyOf(cell)) ?? 0;
    for (const direction of directions) {
      const next = wrap(move(cell, direction));
      if (isWall(next) || distances.has(keyOf(next))) continue;
      distances.set(keyOf(next), distance + 1);
      queue.push(next);
    }
  }
  return distances;
};

/** The shortest way to one place. `null` when it's reached. */
const wayTo = (target: Cell) => {
  const distances = distancesTo(target);
  const distanceOf = (cell: Cell) =>
    distances.get(keyOf(wrap(cell))) ?? Number.POSITIVE_INFINITY;
  return (cell: Cell): Direction | null =>
    directions.find(
      (direction) => distanceOf(move(cell, direction)) < distanceOf(cell),
    ) ?? null;
};
export const wayHome = wayTo(HOME);
export const wayOut = wayTo(EXIT);

/** Where someone can go on without turning around. */
export const waysOn = (
  cell: Cell,
  direction: Direction,
): readonly Direction[] =>
  directions.filter(
    (next) => next !== opposite(direction) && isOpen(move(cell, next)),
  );
