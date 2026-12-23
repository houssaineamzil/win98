import {
  createContext,
  type RefObject,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
} from "react";
import type { Size } from "@/shared/geometry";
import type { IconName } from "@/shared/icon-name";
import type { Menu } from "@/shared/menu";
import { useWindows, windows } from "./store";
import { activeWindowId } from "./transitions";
import type { CloseGuard, OpenFiles, WindowId } from "./types";

const LONGEST_FRAME = 100;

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

/** Whether a person can use this window: it's active, without a dialog. */
export const useIsInFront = (): boolean => {
  const id = useWindowId();
  return useWindows(
    (state) =>
      activeWindowId(state) === id && state.windows[id]?.dialogCount === 0,
  );
};

/** For games: also pauses by itself when the window is no longer in front. */
export const usePause = () => {
  const isInFront = useIsInFront();
  const [isPaused, setIsPaused] = useState(false);
  if (!isInFront && !isPaused) setIsPaused(true);
  return [isPaused, setIsPaused] as const;
};

/**
 * Calls `onFrame` before each picture on the screen, with the milliseconds
 * since the last one. Waits while a menu of the window is open.
 */
export const useFrames = (
  contentRef: RefObject<HTMLElement | null>,
  isRunning: boolean,
  onFrame: (elapsed: number) => void,
): void => {
  const handle = useEffectEvent((elapsed: number) => {
    const window = contentRef.current?.closest('[role="region"]');
    if (!window?.querySelector('[role="menu"]')) onFrame(elapsed);
  });
  useEffect(() => {
    if (!isRunning) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function next(now) {
      frame = requestAnimationFrame(next);
      // After a hidden tab, the game goes on where it was.
      handle(Math.min(Math.max(0, now - last), LONGEST_FRAME));
      last = now;
    });
    return () => cancelAnimationFrame(frame);
  }, [isRunning]);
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
  const isListening = useIsInFront();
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

/** Lets people drop files on this window to open them. */
export const useDroppedFiles = (openFiles: OpenFiles): void => {
  const id = useWindowId();
  const open = useEffectEvent(openFiles);
  useEffect(() => {
    windows.update(id, { openFiles: (paths) => open(paths) });
    return () => windows.update(id, { openFiles: null });
  }, [id]);
};
