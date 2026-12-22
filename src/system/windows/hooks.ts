import { createContext, use, useEffect } from "react";
import type { Menu } from "@/shared/menu";
import { useWindows, windows } from "./store";
import { activeWindowId } from "./transitions";
import type { CloseGuard, WindowId } from "./types";

export const WindowIdContext = createContext<WindowId | null>(null);

/** The id of the window this component is shown in. */
export const useWindowId = (): WindowId => {
  const id = use(WindowIdContext);
  if (!id) throw new Error("This hook only works inside an app window.");
  return id;
};

export const useIsActiveWindow = (id: WindowId): boolean =>
  useWindows((state) => activeWindowId(state) === id);

export const useWindowTitle = (title: string): void => {
  const id = useWindowId();
  useEffect(() => windows.update(id, { title }), [id, title]);
};

/** Sets the window's menu bar. Memoize `menus`. */
export const useWindowMenus = (menus: readonly Menu[]): void => {
  const id = useWindowId();
  useEffect(() => windows.update(id, { menus }), [id, menus]);
};

/** Asks `guard` before closing while there is unsaved work. */
export const useCloseGuard = (
  hasUnsavedChanges: boolean,
  guard: CloseGuard,
): void => {
  const id = useWindowId();
  useEffect(() => {
    windows.update(id, {
      hasUnsavedChanges,
      closeGuard: hasUnsavedChanges ? guard : null,
    });
    // An app that crashed must not keep its window open.
    return () =>
      windows.update(id, { hasUnsavedChanges: false, closeGuard: null });
  }, [id, hasUnsavedChanges, guard]);
};
