import {
  createContext,
  type RefObject,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
} from "react";
import type { Size } from "@/shared/geometry";
import type { IconName } from "@/shared/icon-name";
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

export const useWindowIcon = (icon: IconName): void => {
  const id = useWindowId();
  useEffect(() => windows.update(id, { icon }), [id, icon]);
};

/** Sets the window's menus and their shortcuts. Memoize `menus`. */
export const useWindowMenus = (
  menus: readonly Menu[],
  { drawsOwnMenus = false }: { readonly drawsOwnMenus?: boolean } = {},
): void => {
  const id = useWindowId();
  useEffect(
    () => windows.update(id, { menus, drawsOwnMenus }),
    [id, menus, drawsOwnMenus],
  );
};

/** Makes the window exactly big enough for what is in it. */
export const useContentSize = ({ width, height }: Size): void => {
  const id = useWindowId();
  // Before painting, so the window never shows at the wrong size.
  useLayoutEffect(
    () => windows.update(id, { contentSize: { width, height } }),
    [id, width, height],
  );
};

/** Whether this window is minimized, for programs that then pause. */
export const useIsMinimized = (): boolean => {
  const id = useWindowId();
  return useWindows((state) => state.windows[id]?.isMinimized ?? false);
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

/**
 * Listens to the keyboard while the window is in front, also when nothing in
 * it has the focus. `contentRef` is any element inside the window.
 */
export const useWindowKeys = (
  contentRef: RefObject<HTMLElement | null>,
  onKeyDown: (event: KeyboardEvent) => void,
): void => {
  const id = useWindowId();
  const isListening = useWindows((state) => {
    const window = state.windows[id];
    return activeWindowId(state) === id && window?.dialogCount === 0;
  });
  const handle = useEffectEvent((event: KeyboardEvent) => {
    const { target } = event;
    if (!(target instanceof Element) || event.defaultPrevented) return;
    const window = contentRef.current?.closest('[role="region"]');
    const isOurs = target === document.body || window?.contains(target);
    // Menus have keys of their own.
    if (isOurs && !target.closest('[role="menubar"]')) onKeyDown(event);
  });
  useEffect(() => {
    if (!isListening) return;
    const listen = (event: KeyboardEvent) => handle(event);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, [isListening]);
};
