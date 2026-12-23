import { describe, expect, it } from "vitest";
import { poseAt } from "./motion";

describe("the flower box", () => {
  it("stays on the screen, whatever its shape", () => {
    for (const aspect of [0.1, 0.5, 16 / 9, 4]) {
      for (let seconds = 0; seconds < 600; seconds += 0.37) {
        const { x, y, bloom } = poseAt(seconds, aspect);
        expect(Math.abs(x)).toBeLessThanOrEqual(aspect);
        expect(Math.abs(y)).toBeLessThanOrEqual(1);
        expect(bloom).toBeGreaterThanOrEqual(-1.1);
        expect(bloom).toBeLessThanOrEqual(5.1);
      }
    }
  });

  it("moves smoothly", () => {
    for (let seconds = 0; seconds < 60; seconds += 0.02) {
      const from = poseAt(seconds, 1.5);
      const to = poseAt(seconds + 0.02, 1.5);
      expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeLessThan(0.02);
    }
  });
});
