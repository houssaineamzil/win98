export {
  useCloseGuard,
  useContentSize,
  useDroppedFiles,
  useFrames,
  useIsActiveWindow,
  useIsInFront,
  useIsMinimized,
  usePause,
  useWindowIcon,
  useWindowId,
  useWindowKeys,
  useWindowMenus,
  useWindowTitle,
  WindowIdContext,
} from "./hooks";
export { useWindows, windows } from "./store";
export { activeWindowId, canMinimizeAll, canTile } from "./transitions";
export type {
  CloseGuard,
  WindowFeatures,
  WindowId,
  WindowRecord,
} from "./types";
