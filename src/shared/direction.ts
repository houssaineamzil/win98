export type Direction = "up" | "down" | "left" | "right";

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export const directions: readonly Direction[] = ["up", "left", "down", "right"];

const steps: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const opposites: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export const opposite = (direction: Direction): Direction =>
  opposites[direction];

export const move = (
  { x, y }: Cell,
  direction: Direction,
  distance = 1,
): Cell => ({
  x: x + steps[direction].x * distance,
  y: y + steps[direction].y * distance,
});

export const isSameCell = (a: Cell, b: Cell): boolean =>
  a.x === b.x && a.y === b.y;

const keys = new Map<string, Direction>([
  ["arrowup", "up"],
  ["arrowdown", "down"],
  ["arrowleft", "left"],
  ["arrowright", "right"],
  ["w", "up"],
  ["s", "down"],
  ["a", "left"],
  ["d", "right"],
]);

/** Where the arrow keys, or W, A, S and D, point to. */
export const directionOfKey = ({
  key,
  ctrlKey,
  metaKey,
  altKey,
}: Pick<
  KeyboardEvent,
  "key" | "ctrlKey" | "metaKey" | "altKey"
>): Direction | null =>
  ctrlKey || metaKey || altKey ? null : (keys.get(key.toLowerCase()) ?? null);
