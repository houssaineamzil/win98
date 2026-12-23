import type { CSSProperties } from "react";
import type { Point } from "@/shared/geometry";
import { type Card, rankOf, suitOf } from "./cards";

/** Every card, back and empty place, in one picture. */
export const SHEET = "/programs/solitaire/cards.png";
export const CARD = { width: 71, height: 96 };

const cell = (column: number, row: number): Point => ({
  x: column * CARD.width,
  y: row * CARD.height,
});

export const faceAt = (card: Card): Point =>
  cell(rankOf(card) - 1, suitOf(card));
export const backAt = (back: number): Point => cell(back + 1, 4);
export const emptyPlace = cell(0, 4);
/** Shown under the stock: whether its cards can be used again. */
export const crossPlace = cell(0, 5);
export const circlePlace = cell(1, 5);

export const pictureStyle = ({ x, y }: Point): CSSProperties => ({
  backgroundPosition: `${-x}px ${-y}px`,
});
