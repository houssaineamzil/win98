import { type Cell, type Direction, move, opposite } from "@/shared/direction";
import { wrap } from "./maze";

/** Something on its way from one cell to the next. */
export interface Mover {
  readonly cell: Cell;
  readonly direction: Direction;
  /** From 0 to 1: how far it is on its way. */
  readonly progress: number;
}

export const positionOf = ({ cell, direction, progress }: Mover): Cell =>
  move(cell, direction, progress);

export const turnAround = ({ cell, direction, progress }: Mover): Mover =>
  progress === 0
    ? { cell, direction: opposite(direction), progress }
    : {
        cell: wrap(move(cell, direction)),
        direction: opposite(direction),
        progress: 1 - progress,
      };

/**
 * Moves by a number of cells. In every cell, `choose` says where to go next,
 * or `null` to stay there.
 */
export const advance = (
  mover: Mover,
  distance: number,
  choose: (cell: Cell, direction: Direction) => Direction | null,
): { readonly mover: Mover; readonly reached: readonly Cell[] } => {
  const reached: Cell[] = [];
  let { cell, direction, progress } = mover;
  let left = distance;
  while (left > 0) {
    if (progress === 0) {
      const next = choose(cell, direction);
      if (!next) break;
      direction = next;
    }
    if (left < 1 - progress) {
      progress += left;
      break;
    }
    left -= 1 - progress;
    progress = 0;
    cell = wrap(move(cell, direction));
    reached.push(cell);
  }
  return { mover: { cell, direction, progress }, reached };
};
