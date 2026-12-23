export interface Level {
  readonly columns: number;
  readonly rows: number;
  readonly mines: number;
}

export type Mark = "none" | "flag" | "question";

export interface Cell {
  readonly hasMine: boolean;
  readonly isOpen: boolean;
  readonly mark: Mark;
  /** How many of the cells around it have a mine. */
  readonly minesAround: number;
}

export interface Game {
  readonly level: Level;
  /** The mines are laid by the first click, so it never hits one. */
  readonly phase: "ready" | "playing" | "won" | "lost";
  /** Row by row. */
  readonly cells: readonly Cell[];
  /** The mines that were stepped on. */
  readonly exploded: ReadonlySet<number>;
}

const coveredCell: Cell = {
  hasMine: false,
  isOpen: false,
  mark: "none",
  minesAround: 0,
};

export const newGame = (level: Level): Game => ({
  level,
  phase: "ready",
  cells: Array.from({ length: level.columns * level.rows }, () => coveredCell),
  exploded: new Set(),
});

export const isOver = ({ phase }: Game): boolean =>
  phase === "won" || phase === "lost";

const steps = [-1, 0, 1];

export const cellsAround = (
  { columns, rows }: Level,
  index: number,
): readonly number[] => {
  const column = index % columns;
  const row = Math.floor(index / columns);
  return steps.flatMap((down) =>
    steps.flatMap((right) => {
      const x = column + right;
      const y = row + down;
      const isOutside = x < 0 || x >= columns || y < 0 || y >= rows;
      return isOutside || (right === 0 && down === 0) ? [] : [y * columns + x];
    }),
  );
};

/** Below zero when there are more flags than mines. */
export const minesLeft = ({ level, cells }: Game): number =>
  level.mines - cells.filter(({ mark }) => mark === "flag").length;

const layMines = (game: Game, safe: number, random: () => number): Game => {
  const { level, cells } = game;
  const spots = cells.map((_cell, index) => index);
  spots.splice(safe, 1);
  const mines = new Set<number>();
  while (mines.size < level.mines && spots.length > 0) {
    const [spot] = spots.splice(Math.floor(random() * spots.length), 1);
    if (spot !== undefined) mines.add(spot);
  }
  return {
    ...game,
    phase: "playing",
    cells: cells.map((cell, index) => ({
      ...cell,
      hasMine: mines.has(index),
      minesAround: cellsAround(level, index).filter((other) => mines.has(other))
        .length,
    })),
  };
};

/** Opens cells, and everything around the ones without mines nearby. */
const openCells = (game: Game, indexes: readonly number[]): Game => {
  const cells = [...game.cells];
  const exploded = new Set<number>();
  const waiting = [...indexes];
  for (let index = waiting.pop(); index !== undefined; index = waiting.pop()) {
    const cell = cells[index];
    if (!cell || cell.isOpen || cell.mark === "flag") continue;
    cells[index] = { ...cell, isOpen: true, mark: "none" };
    if (cell.hasMine) exploded.add(index);
    else if (cell.minesAround === 0) {
      waiting.push(...cellsAround(game.level, index));
    }
  }

  if (exploded.size > 0) return { ...game, phase: "lost", cells, exploded };
  if (cells.some((cell) => !cell.hasMine && !cell.isOpen)) {
    return { ...game, cells };
  }
  return {
    ...game,
    phase: "won",
    cells: cells.map((cell) =>
      cell.hasMine ? { ...cell, mark: "flag" } : cell,
    ),
  };
};

export const openCell = (
  game: Game,
  index: number,
  random: () => number,
): Game => {
  const cell = game.cells[index];
  if (isOver(game) || !cell || cell.isOpen || cell.mark === "flag") return game;
  const started = game.phase === "ready" ? layMines(game, index, random) : game;
  return openCells(started, [index]);
};

/** Opens everything around a number that has all of its flags. */
export const openAround = (game: Game, index: number): Game => {
  const cell = game.cells[index];
  if (isOver(game) || !cell?.isOpen || cell.minesAround === 0) return game;
  const around = cellsAround(game.level, index);
  const flags = around.filter((other) => game.cells[other]?.mark === "flag");
  return flags.length === cell.minesAround ? openCells(game, around) : game;
};

/** Goes from nothing to a flag, to a question mark, and back to nothing. */
export const changeMark = (
  game: Game,
  index: number,
  usesQuestionMarks: boolean,
): Game => {
  const cell = game.cells[index];
  if (isOver(game) || !cell || cell.isOpen) return game;
  const next: Record<Mark, Mark> = {
    none: "flag",
    flag: usesQuestionMarks ? "question" : "none",
    question: "none",
  };
  return {
    ...game,
    cells: game.cells.with(index, { ...cell, mark: next[cell.mark] }),
  };
};
