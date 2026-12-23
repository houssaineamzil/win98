import { describe, expect, it } from "vitest";
import { shrink } from "./picture";

describe("shrink", () => {
  it.each([
    [
      [640, 480],
      [640, 480],
    ],
    [
      [2560, 1440],
      [2560, 1440],
    ],
    [
      [5120, 2880],
      [2560, 1440],
    ],
    [
      [1000, 5120],
      [500, 2560],
    ],
    [
      [100_000, 1],
      [2560, 1],
    ],
  ] as const)("%j becomes %j", ([width, height], [wide, high]) => {
    expect(shrink(width, height)).toEqual({ width: wide, height: high });
  });
});
