export {
  useCloseGuard,
  useContentSize,
  useIsActiveWindow,
  useIsMinimized,
  useWindowIcon,
  useWindowId,
  useWindowMenus,
  useWindowTitle,
  WindowIdContext,
} from "./hooks";
export { useWindows, windows } from "./store";
export { activeWindowId } from "./transitions";
export type {
  CloseGuard,
  WindowFeatures,
  WindowId,
  WindowRecord,
} from "./types";
