import { beforeEach, describe, expect, it, vi } from "vitest";
import { useWindows, windows } from "./store";
import { activeWindowId, emptyState } from "./transitions";

const open = (maximizable = true) =>
  windows.open({
    appId: "test",
    title: "Test",
    icon: "notepad-0",
    size: { width: 400, height: 300 },
    content: null,
    features: {
      minSize: { width: 100, height: 100 },
      resizable: true,
      minimizable: true,
      maximizable,
    },
  });
const active = () => activeWindowId(useWindows.getState());
const record = (id: ReturnType<typeof open>) =>
  useWindows.getState().windows[id];

describe("windows", () => {
  beforeEach(() => {
    useWindows.setState(emptyState, true);
    windows.setArea({ width: 1280, height: 762 });
  });

  it("activates the next window down when the top one closes", async () => {
    const [first, second, third] = [open(), open(), open()];
    windows.focus(first);
    await windows.requestClose(first);
    expect(active()).toBe(third);
    windows.minimize(third);
    expect(active()).toBe(second);
  });

  it("has no active window while the desktop is in use", () => {
    const first = open();
    windows.activateDesktop();
    expect(active()).toBeNull();
    windows.focus(first);
    expect(active()).toBe(first);
    windows.activateDesktop();
    const second = open();
    expect(active()).toBe(second);
    // Still beside the window that was on top.
    expect(record(second)?.frame.x).toBe((record(first)?.frame.x ?? 0) + 22);
  });

  it("tiles windows over the whole desktop, without the minimized ones", () => {
    const [first, second, hidden] = [open(), open(), open()];
    windows.toggleMaximized(first);
    windows.minimize(hidden);
    windows.tileVertically();
    expect(record(first)).toMatchObject({
      isMaximized: false,
      frame: { x: 0, y: 0, width: 640, height: 762 },
    });
    expect(record(second)?.frame).toEqual({
      x: 640,
      y: 0,
      width: 640,
      height: 762,
    });
    expect(record(hidden)?.frame.width).toBe(400);
    windows.tileHorizontally();
    expect(record(second)?.frame).toEqual({
      x: 0,
      y: 381,
      width: 1280,
      height: 381,
    });
  });

  it("undoes an arrangement, until another window opens", () => {
    const [first, second] = [open(), open()];
    const before = record(first)?.frame;
    windows.toggleMaximized(second);
    windows.tileVertically();
    windows.undoArrangement();
    expect(record(first)?.frame).toEqual(before);
    expect(record(second)?.isMaximized).toBe(true);
    windows.minimizeAll();
    expect(active()).toBeNull();
    windows.undoArrangement();
    expect(active()).toBe(second);
    windows.cascade();
    open();
    expect(useWindows.getState().undoable).toBeNull();
  });

  it("cascades windows so that every title bar shows", () => {
    const [first, second] = [open(), open()];
    windows.cascade();
    expect(record(first)?.frame).toMatchObject({ x: 0, y: 0 });
    expect(record(second)?.frame).toMatchObject({ x: 22, y: 22 });
  });

  it("has no active window when all are minimized", () => {
    const [first, second] = [open(), open()];
    windows.minimizeAll();
    expect(active()).toBeNull();
    windows.focus(first);
    expect(active()).toBe(first);
    expect(record(second)?.isMinimized).toBe(true);
  });

  it("restores the resized frame after maximizing and minimizing", () => {
    const id = open();
    const frame = { x: 20, y: 30, width: 500, height: 420 };
    windows.setFrame(id, frame);
    windows.toggleMaximized(id);
    windows.minimize(id);
    windows.focus(id);
    expect(record(id)?.isMaximized).toBe(true);
    windows.toggleMaximized(id);
    expect(record(id)?.frame).toEqual(frame);
  });

  it("doesn't maximize fixed-size windows", () => {
    const id = open(false);
    windows.toggleMaximized(id);
    expect(record(id)?.isMaximized).toBe(false);
  });

  it("keeps title bars reachable when the screen shrinks", () => {
    const id = open();
    windows.setFrame(id, { x: 1200, y: 700, width: 400, height: 300 });
    windows.setArea({ width: 500, height: 400 });
    expect(record(id)?.frame).toMatchObject({ x: 440, y: 372 });
  });

  it("fits new windows inside a small screen", () => {
    windows.setArea({ width: 320, height: 240 });
    expect(record(open())?.frame).toEqual({
      x: 0,
      y: 0,
      width: 320,
      height: 240,
    });
  });

  it("asks the guard once and respects its answer", async () => {
    const id = open();
    const answer = Promise.withResolvers<boolean>();
    const closeGuard = vi.fn(() => answer.promise);
    windows.update(id, { closeGuard });
    const attempts = [windows.requestClose(id), windows.requestClose(id)];
    answer.resolve(false);
    expect(await Promise.all(attempts)).toEqual([false, false]);
    expect(closeGuard).toHaveBeenCalledTimes(1);
    expect(record(id)).toBeDefined();

    closeGuard.mockResolvedValue(true);
    expect(await windows.requestClose(id)).toBe(true);
    expect(record(id)).toBeUndefined();
  });
});
