import { clamp, type Point, type Size } from "@/shared/geometry";

export const CELL = 75;

export type Positions = ReadonlyMap<string, Point>;

const rowsIn = ({ height }: Size) => Math.max(1, Math.floor(height / CELL));
const columnsIn = ({ width }: Size) => Math.max(1, Math.floor(width / CELL));

const cellAt = (index: number, rows: number): Point => ({
  x: Math.floor(index / rows) * CELL,
  y: (index % rows) * CELL,
});

const isSamePlace = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) < CELL && Math.abs(a.y - b.y) < CELL;

const keepInside = ({ x, y }: Point, area: Size): Point => ({
  x: clamp(x, 0, Math.max(0, area.width - CELL)),
  y: clamp(y, 0, Math.max(0, area.height - CELL)),
});

/** Down the first column, then the next one. */
export const gridOf = (ids: readonly string[], area: Size): Positions =>
  new Map(ids.map((id, index) => [id, cellAt(index, rowsIn(area))]));

/** In the order of their columns. What has no position comes last. */
export const sortByPosition = (
  ids: readonly string[],
  positions: Positions,
): readonly string[] => {
  const columnOf = ({ x }: Point) => Math.round(x / CELL);
  const placed = ids
    .flatMap((id) => {
      const at = positions.get(id);
      return at ? [{ id, at }] : [];
    })
    .sort(
      (a, b) =>
        columnOf(a.at) - columnOf(b.at) || a.at.y - b.at.y || a.at.x - b.at.x,
    )
    .map(({ id }) => id);
  return [...placed, ...ids.filter((id) => !positions.has(id))];
};

/** The first free cell, or the one closest to `near`. */
const freeCell = (taken: readonly Point[], area: Size, near?: Point): Point => {
  const rows = rowsIn(area);
  const cells = Array.from({ length: rows * columnsIn(area) }, (_, index) =>
    cellAt(index, rows),
  ).filter((cell) => !taken.some((other) => isSamePlace(cell, other)));
  const distance = ({ x, y }: Point) =>
    near ? Math.hypot(x - near.x, y - near.y) : 0;
  const [first, ...others] = cells;
  // A full desktop: on top of another one is better than out of sight.
  if (!first) return keepInside(near ?? { x: 0, y: 0 }, area);
  return others.reduce(
    (best, cell) => (distance(cell) < distance(best) ? cell : best),
    first,
  );
};

/** Where each icon shows. New ones go to the first free cells. */
export const placeIcons = (
  ids: readonly string[],
  positions: Positions,
  area: Size,
): Positions => {
  const placed = new Map<string, Point>();
  for (const id of ids) {
    const at = positions.get(id);
    if (at) placed.set(id, keepInside(at, area));
  }
  for (const id of ids) {
    if (!placed.has(id)) placed.set(id, freeCell([...placed.values()], area));
  }
  return placed;
};

/** Moves every icon to a cell of the grid that is close to it. */
export const lineUp = (positions: Positions, area: Size): Positions => {
  const placed = new Map<string, Point>();
  for (const id of sortByPosition([...positions.keys()], positions)) {
    const near = positions.get(id);
    if (near) placed.set(id, freeCell([...placed.values()], area, near));
  }
  return placed;
};

export interface Drop {
  readonly ids: readonly string[];
  /** How far they were dragged. */
  readonly by: Point;
  /** Where the mouse was, on the desktop. */
  readonly at: Point;
}

/** Without Auto Arrange: exactly there, unless another icon is in the way. */
export const dropFreely = (
  positions: Positions,
  { ids, by, at }: Drop,
  area: Size,
): Positions => {
  const others = [...positions]
    .filter(([id]) => !ids.includes(id))
    .map(([, point]) => point);
  const isOnIcon = others.some(
    ({ x, y }) => at.x >= x && at.x < x + CELL && at.y >= y && at.y < y + CELL,
  );
  const next = new Map(positions);
  for (const id of ids) {
    const from = positions.get(id);
    if (!from) continue;
    const to = keepInside({ x: from.x + by.x, y: from.y + by.y }, area);
    const place = isOnIcon ? freeCell(others, area, to) : to;
    next.set(id, place);
    others.push(place);
  }
  return next;
};

/** For icons from elsewhere: where they were let go, but never stacked. */
export const placeNew = (
  positions: Positions,
  added: Positions,
  area: Size,
): Positions => {
  const next = new Map(positions);
  for (const [id, wanted] of added) {
    const at = keepInside(wanted, area);
    const others = [...next.values()];
    const isTaken = others.some((other) => isSamePlace(other, at));
    next.set(id, isTaken ? freeCell(others, area, at) : at);
  }
  return next;
};

/** With Auto Arrange: between the icons where they were dropped. */
export const dropInOrder = (
  order: readonly string[],
  { ids, at }: Drop,
  area: Size,
): readonly string[] => {
  const rows = rowsIn(area);
  const row = clamp(Math.floor(at.y / CELL), 0, rows - 1);
  const index = Math.max(0, Math.floor(at.x / CELL)) * rows + row;
  const target = order[index];
  if (target !== undefined && ids.includes(target)) return order;
  const moved = order.filter((id) => ids.includes(id));
  const others = order.filter((id) => !ids.includes(id));
  if (target === undefined) return [...others, ...moved];
  const [first = target] = moved;
  // Coming from before it, they take its place and it moves back.
  const isForward = order.indexOf(first) < index;
  const place = others.indexOf(target) + (isForward ? 1 : 0);
  return others.toSpliced(place, 0, ...moved);
};
