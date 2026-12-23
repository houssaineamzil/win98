import { type Cell, move } from "@/shared/direction";
import { COLUMNS, type Game, ROWS } from "./game";

export const CELL = 18;
export const WIDTH = COLUMNS * CELL;
export const HEIGHT = ROWS * CELL;

const LAWN = ["#9ccc5a", "#93c351"] as const;

interface Shades {
  readonly light: string;
  readonly face: string;
  readonly dark: string;
}
const alive: Shades = { light: "#6f9cff", face: "#1f4fd8", dark: "#0b2a86" };
const dead: Shades = { light: "#c8c8c8", face: "#8c8c8c", dark: "#4c4c4c" };

/** A block with the edges of a Windows button. */
const drawBlock = (
  context: CanvasRenderingContext2D,
  { x, y }: Cell,
  { light, face, dark }: Shades,
) => {
  const left = x * CELL + 1;
  const top = y * CELL + 1;
  const size = CELL - 2;
  context.fillStyle = dark;
  context.fillRect(left, top, size, size);
  context.fillStyle = light;
  context.fillRect(left, top, size - 2, size - 2);
  context.fillStyle = face;
  context.fillRect(left + 2, top + 2, size - 4, size - 4);
};

const drawEyes = (
  context: CanvasRenderingContext2D,
  { body: [head], direction }: Game,
) => {
  const isSideways = direction === "left" || direction === "right";
  const middle = move(
    { x: (head.x + 0.5) * CELL, y: (head.y + 0.5) * CELL },
    direction,
    2,
  );
  for (const side of [-4, 4]) {
    const x = middle.x + (isSideways ? 0 : side);
    const y = middle.y + (isSideways ? side : 0);
    context.fillStyle = "white";
    context.fillRect(x - 2, y - 2, 4, 4);
    const pupil = move({ x, y }, direction);
    context.fillStyle = "black";
    context.fillRect(pupil.x - 1, pupil.y - 1, 2, 2);
  }
};

const drawApple = (context: CanvasRenderingContext2D, { x, y }: Cell) => {
  const left = x * CELL;
  const top = y * CELL;
  context.fillStyle = "#5a3210";
  context.fillRect(left + 8, top + 2, 2, 4);
  context.fillStyle = "#1c8a1c";
  context.fillRect(left + 10, top + 2, 4, 2);
  context.fillStyle = "#8c0000";
  context.fillRect(left + 4, top + 5, 10, 11);
  context.fillRect(left + 3, top + 6, 12, 8);
  context.fillStyle = "#e01818";
  context.fillRect(left + 4, top + 6, 9, 8);
  context.fillStyle = "#ffb0b0";
  context.fillRect(left + 5, top + 7, 2, 3);
};

export const draw = (context: CanvasRenderingContext2D, game: Game): void => {
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLUMNS; x += 1) {
      context.fillStyle = (x + y) % 2 === 0 ? LAWN[0] : LAWN[1];
      context.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
  }
  if (game.apple) drawApple(context, game.apple);
  const shades = game.phase === "lost" ? dead : alive;
  for (const part of game.body.toReversed()) drawBlock(context, part, shades);
  drawEyes(context, game);
};
