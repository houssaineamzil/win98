import { clamp } from "@/shared/geometry";
import type { Level } from "./game";

export type RankedLevel = "beginner" | "intermediate" | "expert";
export type LevelName = RankedLevel | "custom";

export const rankedLevels: Record<RankedLevel, Level> = {
  beginner: { columns: 9, rows: 9, mines: 10 },
  intermediate: { columns: 16, rows: 16, mines: 40 },
  expert: { columns: 30, rows: 16, mines: 99 },
};

export const rankedNames: readonly RankedLevel[] = [
  "beginner",
  "intermediate",
  "expert",
];

/** The nearest board that Minesweeper allows. */
export const allowedLevel = ({ columns, rows, mines }: Level): Level => {
  const size = {
    columns: clamp(Math.trunc(columns), 9, 30),
    rows: clamp(Math.trunc(rows), 9, 24),
  };
  const mostMines = (size.columns - 1) * (size.rows - 1);
  return { ...size, mines: clamp(Math.trunc(mines), 10, mostMines) };
};
