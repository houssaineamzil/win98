import { type Cell, type Direction, move } from "@/shared/direction";
import {
  COLUMNS,
  EXIT,
  HOME,
  isOpen,
  ROWS,
  wayHome,
  wayOut,
  waysOn,
} from "./maze";
import { advance, type Mover, turnAround } from "./mover";

/** Named after how each one hunts. */
export type GhostName = "chaser" | "ambusher" | "flanker" | "shy";

export interface Ghost {
  readonly name: GhostName;
  readonly mover: Mover;
  /** Eaten ones are only eyes, on their way home. */
  readonly state: "waiting" | "leaving" | "roaming" | "eaten";
  readonly isFrightened: boolean;
  /** Milliseconds it stays in the house. */
  readonly wait: number;
}

const inHouse = (name: GhostName, x: number, wait: number): Ghost => ({
  name,
  mover: { cell: { x, y: HOME.y }, direction: "up", progress: 0 },
  state: "waiting",
  isFrightened: false,
  wait,
});

export const newGhosts = (): readonly Ghost[] => [
  {
    ...inHouse("chaser", EXIT.x, 0),
    mover: { cell: EXIT, direction: "left", progress: 0 },
    state: "roaming",
  },
  inHouse("ambusher", 9, 2000),
  inHouse("flanker", 8, 6000),
  inHouse("shy", 10, 10_000),
];

/** Where each one goes while they leave Pac-Man alone. */
const corners: Record<GhostName, Cell> = {
  chaser: { x: COLUMNS - 2, y: 0 },
  ambusher: { x: 1, y: 0 },
  flanker: { x: COLUMNS - 2, y: ROWS - 1 },
  shy: { x: 1, y: ROWS - 1 },
};

const apart = (a: Cell, b: Cell): number => Math.hypot(a.x - b.x, a.y - b.y);

export interface Hunt {
  readonly pacman: Mover;
  /** Where the chaser is, which the flanker looks at. */
  readonly chaser: Cell;
  readonly isScattering: boolean;
}

export const targetOf = (
  { name, mover }: Pick<Ghost, "name" | "mover">,
  { pacman, chaser, isScattering }: Hunt,
): Cell => {
  if (isScattering) return corners[name];
  const { cell, direction } = pacman;
  switch (name) {
    case "chaser":
      return cell;
    case "ambusher":
      return move(cell, direction, 4);
    case "flanker": {
      // Opposite the chaser, seen from just ahead of Pac-Man.
      const ahead = move(cell, direction, 2);
      return { x: 2 * ahead.x - chaser.x, y: 2 * ahead.y - chaser.y };
    }
    case "shy":
      return apart(mover.cell, cell) > 6 ? cell : corners.shy;
  }
};

interface Speeds {
  readonly normal: number;
  readonly frightened: number;
  readonly eaten: number;
}

const chooseWay = (
  ghost: Ghost,
  hunt: Hunt,
  random: () => number,
): ((cell: Cell, direction: Direction) => Direction | null) => {
  if (ghost.state === "eaten") return wayHome;
  if (ghost.state === "leaving") return wayOut;
  return (cell, direction) => {
    const ways = waysOn(cell, direction);
    if (ghost.isFrightened) {
      return ways[Math.floor(random() * ways.length)] ?? null;
    }
    const target = targetOf(ghost, hunt);
    const [best] = ways.toSorted(
      (a, b) => apart(move(cell, a), target) - apart(move(cell, b), target),
    );
    return best ?? null;
  };
};

/** `seconds` have passed. */
export const moveGhost = (
  ghost: Ghost,
  seconds: number,
  speeds: Speeds,
  hunt: Hunt,
  random: () => number,
): Ghost => {
  if (ghost.state === "waiting") {
    const wait = ghost.wait - seconds * 1000;
    return wait > 0 ? { ...ghost, wait } : { ...ghost, state: "leaving" };
  }
  const speed =
    ghost.state === "eaten"
      ? speeds.eaten
      : ghost.isFrightened
        ? speeds.frightened
        : speeds.normal;
  const { mover } = advance(
    ghost.mover,
    speed * seconds,
    chooseWay(ghost, hunt, random),
  );
  const { cell, progress } = mover;
  const isAt = (place: Cell) =>
    progress === 0 && cell.x === place.x && cell.y === place.y;
  if (ghost.state === "eaten" && isAt(HOME)) {
    return { ...ghost, mover, state: "leaving" };
  }
  if (ghost.state === "leaving" && isAt(EXIT)) {
    return {
      ...ghost,
      mover: { ...mover, direction: random() < 0.5 ? "left" : "right" },
      state: "roaming",
    };
  }
  return { ...ghost, mover };
};

/** After a power pellet. Eyes have nothing to fear. */
export const frighten = (ghost: Ghost): Ghost => {
  if (ghost.state === "eaten") return ghost;
  const isOut = ghost.state === "roaming" && isOpen(ghost.mover.cell);
  return {
    ...ghost,
    mover: isOut ? turnAround(ghost.mover) : ghost.mover,
    isFrightened: true,
  };
};
