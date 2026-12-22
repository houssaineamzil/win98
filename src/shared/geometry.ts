export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export type Rect = Point & Size;

export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export const centerOver = (size: Size, target: Rect): Rect => ({
  ...size,
  x: Math.max(0, Math.round(target.x + (target.width - size.width) / 2)),
  y: Math.max(0, Math.round(target.y + (target.height - size.height) / 2)),
});
