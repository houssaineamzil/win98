import { centerOver, clamp, type Rect, type Size } from "@/shared/geometry";
import type { WindowId, WindowRecord, WindowsState } from "./types";

const CASCADE_OFFSET = 22;
const FIRST_POSITION = { x: 150, y: 150 };
/** Enough of the title bar to grab the window and drag it back. */
const REACHABLE = { width: 60, height: 28 };

export const emptyState: WindowsState = { windows: {}, stack: [], area: null };

export const updateWindow = (
  state: WindowsState,
  id: WindowId,
  changes: Partial<Omit<WindowRecord, "id">>,
): WindowsState => {
  const current = state.windows[id];
  if (!current) return state;
  return {
    ...state,
    windows: { ...state.windows, [id]: { ...current, ...changes } },
  };
};

/** The topmost window that isn't minimized. Derived, so it can't go stale. */
export const activeWindowId = (state: WindowsState): WindowId | null =>
  state.stack.findLast((id) => !state.windows[id]?.isMinimized) ?? null;

const without = (stack: readonly WindowId[], id: WindowId) =>
  stack.filter((other) => other !== id);

const keepReachable = (frame: Rect, area: Size | null): Rect =>
  area
    ? {
        ...frame,
        x: clamp(
          frame.x,
          REACHABLE.width - frame.width,
          Math.max(0, area.width - REACHABLE.width),
        ),
        y: clamp(frame.y, 0, Math.max(0, area.height - REACHABLE.height)),
      }
    : frame;

/** Centres the first window, then steps down and right from the active one. */
export const nextFrame = (state: WindowsState, size: Size): Rect => {
  const activeId = activeWindowId(state);
  const active = activeId ? state.windows[activeId] : undefined;
  const position = active
    ? {
        x: active.frame.x + CASCADE_OFFSET,
        y: active.frame.y + CASCADE_OFFSET,
      }
    : state.area
      ? centerOver(size, { x: 0, y: 0, ...state.area })
      : FIRST_POSITION;
  if (!state.area) return { ...size, x: position.x, y: position.y };

  const width = Math.min(size.width, state.area.width);
  const height = Math.min(size.height, state.area.height);
  return {
    width,
    height,
    x: clamp(position.x, 0, state.area.width - width),
    y: clamp(position.y, 0, state.area.height - height),
  };
};

export const openWindow = (
  state: WindowsState,
  record: WindowRecord,
): WindowsState => ({
  ...state,
  windows: { ...state.windows, [record.id]: record },
  stack: [...without(state.stack, record.id), record.id],
});

export const closeWindow = (
  state: WindowsState,
  id: WindowId,
): WindowsState => {
  const { [id]: _closed, ...windows } = state.windows;
  return { ...state, windows, stack: without(state.stack, id) };
};

export const focusWindow = (
  state: WindowsState,
  id: WindowId,
): WindowsState => {
  if (!state.windows[id] || activeWindowId(state) === id) return state;
  return {
    ...updateWindow(state, id, { isMinimized: false }),
    stack: [...without(state.stack, id), id],
  };
};

export const minimizeWindow = (
  state: WindowsState,
  id: WindowId,
): WindowsState => {
  if (!state.windows[id]) return state;
  return {
    ...updateWindow(state, id, { isMinimized: true }),
    stack: [id, ...without(state.stack, id)],
  };
};

export const toggleMaximized = (
  state: WindowsState,
  id: WindowId,
): WindowsState => {
  const current = state.windows[id];
  if (!current?.features.maximizable) return state;
  return updateWindow(state, id, { isMaximized: !current.isMaximized });
};

export const setFrame = (
  state: WindowsState,
  id: WindowId,
  frame: Rect,
): WindowsState =>
  updateWindow(state, id, { frame: keepReachable(frame, state.area) });

export const resizeWindow = (
  state: WindowsState,
  id: WindowId,
  size: Size,
): WindowsState => {
  const { area } = state;
  const frame = state.windows[id]?.frame;
  if (!frame) return state;
  const keepInside = (position: number, length: number, space = Infinity) =>
    Math.max(0, Math.min(position, space - length));
  return setFrame(state, id, {
    ...size,
    x: keepInside(frame.x, size.width, area?.width),
    y: keepInside(frame.y, size.height, area?.height),
  });
};

/** Keeps every title bar reachable when the browser window changes size. */
export const setArea = (state: WindowsState, area: Size): WindowsState =>
  state.stack.reduce<WindowsState>(
    (next, id) => {
      const current = next.windows[id];
      return current ? setFrame(next, id, current.frame) : next;
    },
    { ...state, area },
  );
