import { centerOver, clamp, type Rect, type Size } from "@/shared/geometry";
import type {
  ArrangementKind,
  WindowId,
  WindowRecord,
  WindowsState,
} from "./types";

const CASCADE_OFFSET = 22;
const FIRST_POSITION = { x: 150, y: 150 };
/** Enough of the title bar to grab the window and drag it back. */
const REACHABLE = { width: 60, height: 28 };

export const emptyState: WindowsState = {
  windows: {},
  stack: [],
  isDesktopActive: false,
  area: null,
  undoable: null,
};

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

/** The topmost window that isn't minimized. */
const topWindowId = (state: WindowsState): WindowId | null =>
  state.stack.findLast((id) => !state.windows[id]?.isMinimized) ?? null;

/** Derived, so it can't go stale. */
export const activeWindowId = (state: WindowsState): WindowId | null =>
  state.isDesktopActive ? null : topWindowId(state);

export const activateDesktop = (state: WindowsState): WindowsState =>
  state.isDesktopActive ? state : { ...state, isDesktopActive: true };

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

/** Centres the first window, then steps down and right from the top one. */
export const nextFrame = (state: WindowsState, size: Size): Rect => {
  const topId = topWindowId(state);
  const top = topId ? state.windows[topId] : undefined;
  const position = top
    ? {
        x: top.frame.x + CASCADE_OFFSET,
        y: top.frame.y + CASCADE_OFFSET,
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
  undoable: null,
  isDesktopActive: false,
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
    isDesktopActive: false,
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

/** The windows on the desktop, bottom to top. */
const visibleWindows = ({ windows, stack }: WindowsState) =>
  stack.flatMap((id) => {
    const window = windows[id];
    const isShown =
      window && !window.isMinimized && !window.features.isFrameless;
    return isShown ? [window] : [];
  });

export const canTile = (state: WindowsState): boolean =>
  visibleWindows(state).length > 0;

const canMinimize = ({ isMinimized, features }: WindowRecord) =>
  !isMinimized && features.minimizable;

export const canMinimizeAll = ({ windows }: WindowsState): boolean =>
  Object.values(windows).some(canMinimize);

export const minimizeAll = (state: WindowsState): WindowsState =>
  state.stack.reduce((next, id) => {
    const window = next.windows[id];
    return window && canMinimize(window) ? minimizeWindow(next, id) : next;
  }, state);

/** Changes all windows at once, and remembers how they were. */
export const arrange = (
  state: WindowsState,
  kind: ArrangementKind,
  change: (state: WindowsState) => WindowsState,
): WindowsState => {
  const { windows, stack } = state;
  const next = change(state);
  return next === state
    ? state
    : { ...next, undoable: { kind, windows, stack } };
};

/** Puts back every window that is still open. */
export const undoArrangement = (state: WindowsState): WindowsState => {
  const { undoable } = state;
  if (!undoable) return state;
  const restored = state.stack.reduce((next, id) => {
    const before = undoable.windows[id];
    if (!before) return next;
    const { frame, isMaximized, isMinimized } = before;
    return updateWindow(next, id, { frame, isMaximized, isMinimized });
  }, state);
  return {
    ...restored,
    stack: undoable.stack.filter((id) => state.windows[id]),
    undoable: null,
  };
};

/** Puts a window somewhere. One that can't be resized only moves. */
const place = (state: WindowsState, id: WindowId, wanted: Rect) => {
  const current = state.windows[id];
  if (!current) return state;
  const { minSize, resizable } = current.features;
  const { width, height } = resizable
    ? {
        width: Math.max(minSize.width, wanted.width),
        height: Math.max(minSize.height, wanted.height),
      }
    : current.frame;
  return setFrame(updateWindow(state, id, { isMaximized: false }), id, {
    x: wanted.x,
    y: wanted.y,
    width,
    height,
  });
};

/** One behind the other, with every title bar showing. */
export const cascadeWindows = (state: WindowsState): WindowsState => {
  const { area } = state;
  if (!area) return state;
  const width = Math.round(area.width * 0.7);
  const height = Math.round(area.height * 0.7);
  // Starts at the corner again when there is no room for more.
  const steps = Math.max(
    1,
    Math.floor((area.height - height) / CASCADE_OFFSET),
  );
  return visibleWindows(state).reduce((next, { id }, index) => {
    const offset = (index % steps) * CASCADE_OFFSET;
    return place(next, id, { x: offset, y: offset, width, height });
  }, state);
};

/** Side by side. Up to three get a row or column each, more share them. */
export const tileWindows = (
  state: WindowsState,
  direction: "horizontal" | "vertical",
): WindowsState => {
  const { area } = state;
  const visible = visibleWindows(state);
  if (!area || visible.length === 0) return state;
  const groups = visible.length < 4 ? 1 : Math.floor(Math.sqrt(visible.length));
  const perGroup = Math.ceil(visible.length / groups);
  return visible.reduce((next, { id }, index) => {
    const group = Math.floor(index / perGroup);
    const isLast = group === groups - 1;
    const inGroup = isLast ? visible.length - group * perGroup : perGroup;
    const position = index % perGroup;
    const isHorizontal = direction === "horizontal";
    const width = Math.floor(area.width / (isHorizontal ? groups : inGroup));
    const height = Math.floor(area.height / (isHorizontal ? inGroup : groups));
    return place(next, id, {
      x: (isHorizontal ? group : position) * width,
      y: (isHorizontal ? position : group) * height,
      width,
      height,
    });
  }, state);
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
