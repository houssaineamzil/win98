/** How the flower box moves, apart from drawing it. */

/** Blooms from a box with pinched corners, through a ball, to petals. */
const BLOOM = { least: -1.1, most: 5.1, perSecond: 1.6 } as const;
/** Radians per second around each axis. */
const TURNS = [0.9, 0.7, 0.4] as const;
const SPEED = { x: 0.42, y: 0.31 } as const;

/** Half the box, where half the screen's height is 1. */
export const SIZE = 0.16;
/** The petals reach this far from the middle. */
const REACH = SIZE * 2;

/** Goes back and forth between 0 and `length`. */
const bounce = (distance: number, length: number): number => {
  if (length <= 0) return 0;
  const place = distance % (length * 2);
  return place > length ? length * 2 - place : place;
};

export interface Pose {
  readonly bloom: number;
  readonly angles: readonly [number, number, number];
  readonly x: number;
  readonly y: number;
}

export const poseAt = (seconds: number, aspect: number): Pose => {
  const width = Math.max(0, aspect - REACH);
  const height = Math.max(0, 1 - REACH);
  const [x, y, z] = TURNS;
  return {
    bloom:
      BLOOM.least + bounce(seconds * BLOOM.perSecond, BLOOM.most - BLOOM.least),
    angles: [x * seconds, y * seconds, z * seconds],
    x: bounce(seconds * SPEED.x + width * 0.4, width * 2) - width,
    y: height - bounce(seconds * SPEED.y + height * 0.5, height * 2),
  };
};
