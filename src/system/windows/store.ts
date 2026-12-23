import { create } from "zustand";
import type { Rect, Size } from "@/shared/geometry";
import * as transitions from "./transitions";
import type {
  ArrangementKind,
  WindowId,
  WindowRecord,
  WindowsState,
} from "./types";

export const useWindows = create<WindowsState>()(() => transitions.emptyState);

type NewWindow = Pick<
  WindowRecord,
  "appId" | "title" | "icon" | "features" | "content"
> & { readonly size: Size };

type WindowChanges = Partial<
  Pick<
    WindowRecord,
    | "title"
    | "icon"
    | "content"
    | "menus"
    | "drawsOwnMenus"
    | "openFiles"
    | "hasUnsavedChanges"
    | "closeGuard"
    | "dialogCount"
    | "contentSize"
  >
>;

let lastId = 0;
const closing = new Set<WindowId>();

const open = ({ size, ...options }: NewWindow): WindowId => {
  lastId += 1;
  const id: WindowId = `window-${lastId}`;
  useWindows.setState((state) =>
    transitions.openWindow(state, {
      ...options,
      id,
      frame: transitions.nextFrame(state, size),
      contentSize: null,
      isMaximized: false,
      isMinimized: false,
      menus: [],
      drawsOwnMenus: false,
      hasUnsavedChanges: false,
      closeGuard: null,
      openFiles: null,
      dialogCount: 0,
    }),
  );
  return id;
};

const focus = (id: WindowId): void =>
  useWindows.setState((state) => transitions.focusWindow(state, id));

/** Closes a window unless its guard, or a dialog already on it, says no. */
const requestClose = async (id: WindowId): Promise<boolean> => {
  const current = useWindows.getState().windows[id];
  if (!current) return true;
  if (current.dialogCount > 0 || closing.has(id)) {
    focus(id);
    return false;
  }

  if (current.closeGuard) {
    closing.add(id);
    focus(id);
    try {
      if (!(await current.closeGuard())) return false;
    } finally {
      closing.delete(id);
    }
  }
  useWindows.setState((state) => transitions.closeWindow(state, id));
  return true;
};

const arrange = (
  kind: ArrangementKind,
  change: (state: WindowsState) => WindowsState,
): void =>
  useWindows.setState((state) => transitions.arrange(state, kind, change));

export const windows = {
  open,
  focus,
  /** Takes the keyboard from every window. */
  activateDesktop: (): void => useWindows.setState(transitions.activateDesktop),
  requestClose,
  minimize: (id: WindowId): void =>
    useWindows.setState((state) => transitions.minimizeWindow(state, id)),
  minimizeAll: (): void => arrange("Minimize All", transitions.minimizeAll),
  cascade: (): void => arrange("Cascade", transitions.cascadeWindows),
  tileHorizontally: (): void =>
    arrange("Tile", (state) => transitions.tileWindows(state, "horizontal")),
  tileVertically: (): void =>
    arrange("Tile", (state) => transitions.tileWindows(state, "vertical")),
  undoArrangement: (): void => useWindows.setState(transitions.undoArrangement),
  toggleMaximized: (id: WindowId): void =>
    useWindows.setState((state) => transitions.toggleMaximized(state, id)),
  setFrame: (id: WindowId, frame: Rect): void =>
    useWindows.setState((state) => transitions.setFrame(state, id, frame)),
  /** Changes the size, and moves the window if it would leave the screen. */
  resize: (id: WindowId, size: Size): void =>
    useWindows.setState((state) => transitions.resizeWindow(state, id, size)),
  setArea: (area: Size): void =>
    useWindows.setState((state) => transitions.setArea(state, area)),
  update: (id: WindowId, changes: WindowChanges): void =>
    useWindows.setState((state) =>
      transitions.updateWindow(state, id, changes),
    ),
};
