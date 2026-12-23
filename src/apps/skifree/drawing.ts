import type { Point } from "@/shared/geometry";
import type { Game, Skier } from "./game";
import {
  boarder,
  colors,
  monster,
  obstacles,
  type Picture,
  skier,
} from "./pictures";

export const WIDTH = 520;
export const HEIGHT = 420;
/** Where the skier is in the picture: more room below than above. */
export const CENTER: Point = { x: WIDTH / 2, y: 140 };

/** Every dot of a picture is this big. */
const DOT = 2;
/** The tallest picture, so nothing pops up at the edges. */
const MARGIN = 60;
const MARK_CELL = 90;

type Context = CanvasRenderingContext2D;

const drawn = new Map<Picture, HTMLCanvasElement>();

/** Painted dot by dot once, then copied. */
const toCanvas = (picture: Picture): HTMLCanvasElement => {
  const known = drawn.get(picture);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(...picture.map((row) => row.length)) * DOT;
  canvas.height = picture.length * DOT;
  const context = canvas.getContext("2d");
  picture.forEach((row, y) => {
    [...row].forEach((dot, x) => {
      const color = colors[dot];
      if (!context || !color) return;
      context.fillStyle = color;
      context.fillRect(x * DOT, y * DOT, DOT, DOT);
    });
  });
  drawn.set(picture, canvas);
  return canvas;
};

interface Placing {
  readonly isMirrored?: boolean;
  /** Turned around its middle, in radians. */
  readonly angle?: number;
}

/** Puts a picture with the middle of its bottom edge at a point. */
const put = (
  context: Context,
  picture: Picture,
  { x, y }: Point,
  { isMirrored = false, angle = 0 }: Placing = {},
) => {
  const image = toCanvas(picture);
  const { width, height } = image;
  context.save();
  context.translate(Math.round(x), Math.round(y - height / 2));
  if (isMirrored) context.scale(-1, 1);
  context.rotate(angle);
  context.drawImage(image, -width / 2, -height / 2);
  context.restore();
};

const pictureOf = ({ lying, height, heading }: Skier): Picture => {
  if (lying > 0) return skier.crashed;
  if (height > 0) return skier.flying;
  const turned = Math.abs(heading);
  if (turned === 0) return skier.down;
  if (turned === 1) return skier.slightlyRight;
  return turned === 2 ? skier.right : skier.across;
};

const drawSkier = (context: Context, { skier: at }: Game) => {
  if (at.height > 0) {
    context.fillStyle = "#c4d2e4";
    context.beginPath();
    context.ellipse(CENTER.x, CENTER.y, 13, 4, 0, 0, Math.PI * 2);
    context.fill();
  }
  put(
    context,
    pictureOf(at),
    { x: CENTER.x, y: CENTER.y - at.height },
    { isMirrored: at.heading < 0, angle: (at.flip ?? 0) * Math.PI * 2 },
  );
};

const drawTrail = (context: Context, game: Game, toScreen: ToScreen) => {
  context.strokeStyle = "#c4d2e4";
  context.lineWidth = 2;
  for (const side of [-4, 4]) {
    context.beginPath();
    for (const point of game.trail) {
      const { x, y } = toScreen(point);
      if (point.isJoined) context.lineTo(x + side, y);
      else context.moveTo(x + side, y);
    }
    context.stroke();
  }
};

type ToScreen = (point: Point) => Point;

/** Small marks in the snow, which show the speed where nothing stands. */
const drawMarks = (context: Context, { skier: at }: Game) => {
  context.fillStyle = "#d4e0ee";
  const left = at.x - CENTER.x;
  const top = at.y - CENTER.y;
  const firstRow = Math.floor(top / MARK_CELL);
  const firstColumn = Math.floor(left / MARK_CELL);
  for (let row = firstRow; row * MARK_CELL < top + HEIGHT; row += 1) {
    for (
      let column = firstColumn;
      column * MARK_CELL < left + WIDTH;
      column += 1
    ) {
      const mixed = Math.imul(column * 31 + row * 17, 2654435761) >>> 0;
      const x = column * MARK_CELL + (mixed % 71) - left;
      const y = row * MARK_CELL + ((mixed >>> 8) % 73) - top;
      context.fillRect(Math.round(x), Math.round(y), 6, 2);
      context.fillRect(Math.round(x) + 4, Math.round(y) + 4, 4, 2);
    }
  }
};

const drawMonster = (context: Context, game: Game, at: Point) => {
  if (!game.monster) return;
  const { age, x } = game.monster;
  if (game.phase !== "eaten") {
    const isOther = Math.floor(age * 6) % 2 === 1;
    put(context, isOther ? monster.runningOther : monster.running, at, {
      isMirrored: x > game.skier.x,
    });
    return;
  }
  const isChewing = Math.floor(age * 4) % 2 === 1;
  put(context, isChewing ? monster.chewing : monster.running, at);
  // The legs go in last.
  if (age < 1.6) put(context, skier.eaten, { x: at.x, y: at.y - 14 });
};

export const draw = (context: Context, game: Game): void => {
  const { skier: at } = game;
  const toScreen: ToScreen = ({ x, y }) => ({
    x: x - at.x + CENTER.x,
    y: y - at.y + CENTER.y,
  });
  context.imageSmoothingEnabled = false;
  context.fillStyle = "white";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  drawMarks(context, game);
  drawTrail(context, game, toScreen);

  const things: { readonly y: number; readonly paint: () => void }[] = game
    .slope({
      left: at.x - CENTER.x - MARGIN,
      right: at.x + CENTER.x + MARGIN,
      top: at.y - CENTER.y - MARGIN,
      bottom: at.y - CENTER.y + HEIGHT + MARGIN,
    })
    .map((obstacle) => ({
      // Flat on the snow, so always below whoever is on it.
      y:
        obstacle.kind === "ramp" || obstacle.kind === "bump"
          ? Number.NEGATIVE_INFINITY
          : obstacle.y,
      paint: () => put(context, obstacles[obstacle.kind], toScreen(obstacle)),
    }));
  for (const { direction, ...point } of game.boarders) {
    things.push({
      y: point.y,
      paint: () =>
        put(context, boarder, toScreen(point), { isMirrored: direction < 0 }),
    });
  }
  if (game.phase !== "eaten") {
    things.push({
      // In the air, over everything that was jumped.
      y: at.height > 0 ? Number.POSITIVE_INFINITY : at.y,
      paint: () => drawSkier(context, game),
    });
  }
  if (game.monster) {
    const { monster: beast } = game;
    things.push({
      y: beast.y + 1,
      paint: () => drawMonster(context, game, toScreen(beast)),
    });
  }
  things.sort((one, other) => (one.y === other.y ? 0 : one.y - other.y));
  for (const { paint } of things) paint();
};
