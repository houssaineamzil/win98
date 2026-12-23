import type { CSSProperties } from "react";
import { type Cell, type Game, isOver } from "./game";

/** How big one cell of the board is, in pixels. */
export const CELL = 16;

const tiles = {
  covered: [0, 1],
  empty: [1, 1],
  mine: [2, 1],
  flag: [3, 1],
  "wrong-flag": [4, 1],
  "exploded-mine": [5, 1],
  question: [6, 1],
  "pressed-question": [7, 1],
} as const;

export type TileLook = keyof typeof tiles | `${number}`;

const lastLooks = (cell: Cell): TileLook | null => {
  if (cell.hasMine) return cell.mark === "flag" ? "flag" : "mine";
  return cell.mark === "flag" ? "wrong-flag" : null;
};

export const lookOf = (
  game: Game,
  cell: Cell,
  index: number,
  isPressed: boolean,
): TileLook => {
  if (game.exploded.has(index)) return "exploded-mine";
  if (cell.isOpen) return cell.minesAround ? `${cell.minesAround}` : "empty";
  const atTheEnd = isOver(game) ? lastLooks(cell) : null;
  if (atTheEnd) return atTheEnd;
  if (cell.mark === "flag") return "flag";
  if (cell.mark === "question") {
    return isPressed ? "pressed-question" : "question";
  }
  return isPressed ? "empty" : "covered";
};

const at = (x: number, y: number): CSSProperties => ({
  backgroundPosition: `${-x}px ${-y}px`,
});

const isNamed = (look: TileLook): look is keyof typeof tiles => look in tiles;

export const tileStyle = (look: TileLook): CSSProperties => {
  const [column, row] = isNamed(look) ? tiles[look] : [Number(look) - 1, 0];
  return at(column * CELL, row * CELL);
};

export const digitStyle = (digit: string): CSSProperties =>
  at((digit === "-" ? 10 : Number(digit)) * 13, 32);

export type Face = "smile" | "pressed" | "surprised" | "dead" | "cool";
const faces: readonly Face[] = [
  "smile",
  "pressed",
  "surprised",
  "dead",
  "cool",
];

export const faceStyle = (face: Face): CSSProperties =>
  at(faces.indexOf(face) * 26, 55);
