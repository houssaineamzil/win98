import { type Cell, type Direction, move } from "@/shared/direction";
import { CLEARED, DYING, type Game } from "./game";
import type { Ghost, GhostName } from "./ghosts";
import { COLUMNS, cellOf, doors, FRUIT, isWall, ROWS, walls } from "./maze";
import { type Mover, positionOf } from "./mover";

export const CELL = 20;
export const WIDTH = COLUMNS * CELL;
export const HEIGHT = ROWS * CELL;

const FULL = Math.PI * 2;
const BLUE = "#2a3cff";
const colors: Record<GhostName, string> = {
  chaser: "#ff2020",
  ambusher: "#ffb0e0",
  flanker: "#20e8f0",
  shy: "#ffb040",
};

type Context = CanvasRenderingContext2D;

const centerOf = ({ x, y }: Cell): Cell => ({
  x: (x + 0.5) * CELL,
  y: (y + 0.5) * CELL,
});

/** Lines from wall to wall, and what lies between four of them. */
const traceWalls = (context: Context, width: number, color: string) => {
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = width;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  for (const wall of walls) {
    const { x, y } = centerOf(wall);
    const hasRight = wall.x < COLUMNS - 1 && isWall(move(wall, "right"));
    const hasBelow = wall.y < ROWS - 1 && isWall(move(wall, "down"));
    context.moveTo(x, y);
    context.lineTo(hasRight ? x + CELL : x, y);
    if (hasBelow) {
      context.moveTo(x, y);
      context.lineTo(x, y + CELL);
    }
    if (hasRight && hasBelow && isWall({ x: wall.x + 1, y: wall.y + 1 })) {
      context.fillRect(x, y, CELL, CELL);
    }
  }
  context.stroke();
};

/** The empty maze. Drawn once: it's the same in every picture. */
const createMaze = (color: string): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  // The black inside leaves only the edges of the thicker lines.
  traceWalls(context, 12, color);
  traceWalls(context, 8, "black");
  context.fillStyle = "#ffb0e0";
  for (const { x, y } of doors) {
    context.fillRect(x * CELL - 3, (y + 0.5) * CELL - 2, CELL + 6, 4);
  }
  return canvas;
};

const drawDot = (context: Context, cell: Cell, radius: number) => {
  const { x, y } = centerOf(cell);
  context.beginPath();
  context.arc(x, y, radius, 0, FULL);
  context.fill();
};

const angles: Record<Direction, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
};

/** `mouth` is half of its angle: 0 is closed, and π leaves nothing. */
const drawPacman = (context: Context, mover: Mover, mouth: number) => {
  if (mouth >= Math.PI) return;
  const { x, y } = centerOf(positionOf(mover));
  const angle = angles[mover.direction];
  context.fillStyle = "#ffe800";
  context.beginPath();
  context.moveTo(x, y);
  context.arc(x, y, 8.5, angle + mouth, angle + FULL - mouth);
  context.closePath();
  context.fill();
};

const drawGhostBody = (context: Context, { x, y }: Cell, time: number) => {
  const bottom = y + 8;
  const foot = Math.floor(time / 160) % 2 === 0 ? 0 : 1;
  context.beginPath();
  context.arc(x, y - 0.5, 8.5, Math.PI, 0);
  context.lineTo(x + 8.5, bottom);
  // Three feet, that go up and down in turns.
  for (let part = 0; part < 6; part += 1) {
    const isUp = part % 2 === foot;
    context.lineTo(x + 8.5 - (part + 0.5) * (17 / 6), bottom - (isUp ? 3 : 0));
  }
  context.lineTo(x - 8.5, bottom);
  context.closePath();
  context.fill();
};

const drawEyes = (context: Context, { x, y }: Cell, direction: Direction) => {
  for (const side of [-3.5, 3.5]) {
    const eye = move({ x: x + side, y: y - 2 }, direction, 1);
    context.fillStyle = "white";
    context.beginPath();
    context.ellipse(eye.x, eye.y, 2.5, 3.2, 0, 0, FULL);
    context.fill();
    const pupil = move(eye, direction, 1.2);
    context.fillStyle = "#1010a0";
    context.beginPath();
    context.arc(pupil.x, pupil.y, 1.4, 0, FULL);
    context.fill();
  }
};

const drawScaredFace = (context: Context, { x, y }: Cell, color: string) => {
  context.fillStyle = color;
  context.fillRect(x - 4, y - 3, 2, 2);
  context.fillRect(x + 2, y - 3, 2, 2);
  context.strokeStyle = color;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(x - 5, y + 4);
  for (let part = 1; part <= 5; part += 1) {
    context.lineTo(x - 5 + part * 2, y + (part % 2 === 0 ? 4 : 2));
  }
  context.stroke();
};

const drawGhost = (context: Context, ghost: Ghost, game: Game) => {
  const center = centerOf(positionOf(ghost.mover));
  if (ghost.state !== "eaten") {
    // It blinks when the fright is nearly over.
    const isPale =
      game.fright < 2000 && Math.floor(game.fright / 200) % 2 === 1;
    const scared = isPale ? "#f0f0f0" : "#2020d0";
    context.fillStyle = ghost.isFrightened ? scared : colors[ghost.name];
    drawGhostBody(context, center, game.time);
    if (ghost.isFrightened) {
      drawScaredFace(context, center, isPale ? "#e02020" : "#ffd0b0");
      return;
    }
  }
  drawEyes(context, center, ghost.mover.direction);
};

const drawCherries = (context: Context) => {
  const { x, y } = centerOf(FRUIT);
  context.strokeStyle = "#30b030";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(x - 4, y + 2);
  context.quadraticCurveTo(x - 1, y - 5, x + 5, y - 7);
  context.quadraticCurveTo(x + 2, y - 2, x + 4, y + 3);
  context.stroke();
  for (const [left, top] of [
    [-4, 3.5],
    [3.5, 5],
  ] as const) {
    context.fillStyle = "#e01818";
    context.beginPath();
    context.arc(x + left, y + top, 3.8, 0, FULL);
    context.fill();
    context.fillStyle = "white";
    context.fillRect(x + left - 2, y + top - 2, 1.5, 1.5);
  }
};

const mouthOf = ({ phase, time, pacman }: Game): number => {
  if (phase === "dying") {
    // A moment of shock, then the mouth opens until nothing is left.
    return Math.max(0.6, (Math.max(0, time - 400) / (DYING - 500)) * Math.PI);
  }
  // Opens and closes once per cell.
  return phase === "playing"
    ? 0.1 + 0.75 * Math.abs(Math.sin(pacman.progress * Math.PI))
    : 0.6;
};

export const createDrawing = (context: Context): ((game: Game) => void) => {
  const maze = createMaze(BLUE);
  const flashing = createMaze("white");
  return (game) => {
    const { phase, time } = game;
    const isFlashing =
      phase === "cleared" && Math.floor((time / CLEARED) * 8) % 2 === 1;
    context.drawImage(isFlashing ? flashing : maze, 0, 0);

    context.fillStyle = "#ffc8a0";
    for (const key of game.pellets) {
      const { x, y } = centerOf(cellOf(key));
      context.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    if (phase !== "playing" || Math.floor(time / 220) % 2 === 0) {
      for (const key of game.powerPellets) drawDot(context, cellOf(key), 5.5);
    }
    if (game.fruit > 0) drawCherries(context);

    if (phase !== "over") drawPacman(context, game.pacman, mouthOf(game));
    const hasGhosts = phase !== "cleared" && phase !== "over";
    if (hasGhosts && !(phase === "dying" && time > 400)) {
      for (const ghost of game.ghosts) drawGhost(context, ghost, game);
    }
  };
};
