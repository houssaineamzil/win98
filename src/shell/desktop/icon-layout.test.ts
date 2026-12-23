import { describe, expect, it } from "vitest";
import {
  dropFreely,
  dropInOrder,
  gridOf,
  lineUp,
  placeIcons,
  placeNew,
  sortByPosition,
} from "./icon-layout";

// Three rows and four columns.
const area = { width: 310, height: 240 };
const ids = ["a", "b", "c", "d", "e"];
const drop = (moved: string[], x: number, y: number) => ({
  ids: moved,
  by: { x: 0, y: 0 },
  at: { x, y },
});

describe("with Auto Arrange", () => {
  it("fills columns, and reads them back in the same order", () => {
    const grid = gridOf(ids, area);
    expect(grid.get("d")).toEqual({ x: 75, y: 0 });
    expect(sortByPosition(["new", ...ids.toReversed()], grid)).toEqual([
      ...ids,
      "new",
    ]);
  });

  it("puts dropped icons in between", () => {
    const order = (moved: string[], x: number, y: number) =>
      dropInOrder(ids, drop(moved, x, y), area).join("");
    expect(order(["d"], 10, 80)).toBe("adbce");
    expect(order(["a"], 10, 160)).toBe("bcade");
    expect(order(["a", "e"], 10, 160)).toBe("bcaed");
    expect(order(["b"], 300, 200)).toBe("acdeb");
    expect(order(["b"], 10, 80)).toBe("abcde");
  });
});

describe("without Auto Arrange", () => {
  it("leaves an icon where it was dropped, inside the desktop", () => {
    const grid = gridOf(ids, area);
    const move = { ids: ["a"], by: { x: 200, y: 33 }, at: { x: 230, y: 60 } };
    expect(dropFreely(grid, move, area).get("a")).toEqual({ x: 200, y: 33 });
    const far = { ...move, by: { x: 900, y: 900 }, at: { x: 900, y: 900 } };
    expect(dropFreely(grid, far, area).get("a")).toEqual({ x: 235, y: 165 });
  });

  it("never stacks an icon on the one it was dropped on", () => {
    const grid = gridOf(ids, area);
    const move = { ids: ["a"], by: { x: 80, y: 5 }, at: { x: 90, y: 20 } };
    expect(dropFreely(grid, move, area).get("a")).toEqual({ x: 150, y: 0 });
  });

  it("gives new icons the first free cell and keeps the rest", () => {
    const positions = new Map([
      ["a", { x: 0, y: 0 }],
      ["b", { x: 10, y: 100 }],
    ]);
    const placed = placeIcons(["a", "b", "c"], positions, area);
    expect(placed.get("b")).toEqual({ x: 10, y: 100 });
    expect(placed.get("c")).toEqual({ x: 75, y: 0 });
  });

  it("puts files from elsewhere where they were let go, never stacked", () => {
    const grid = gridOf(["a", "b"], area);
    const added = new Map([
      ["free", { x: 160, y: 20 }],
      ["taken", { x: 5, y: 10 }],
    ]);
    const placed = placeNew(grid, added, area);
    expect(placed.get("free")).toEqual({ x: 160, y: 20 });
    expect(placed.get("taken")).toEqual({ x: 75, y: 0 });
  });

  it("keeps every icon in sight on a small or full desktop", () => {
    const small = { width: 80, height: 80 };
    const placed = placeIcons(ids, new Map([["a", { x: 500, y: 500 }]]), small);
    for (const { x, y } of placed.values()) {
      expect(x).toBeLessThanOrEqual(5);
      expect(y).toBeLessThanOrEqual(5);
    }
  });

  it("lines up on the grid without stacking", () => {
    const positions = new Map([
      ["a", { x: 12, y: 8 }],
      ["b", { x: 20, y: 30 }],
      ["c", { x: 160, y: 140 }],
    ]);
    const lined = lineUp(positions, area);
    expect(lined.get("a")).toEqual({ x: 0, y: 0 });
    expect(lined.get("b")).toEqual({ x: 0, y: 75 });
    expect(lined.get("c")).toEqual({ x: 150, y: 150 });
  });
});
