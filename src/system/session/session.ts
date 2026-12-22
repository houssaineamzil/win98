import { useWindows, windows } from "@/system/windows";

/** Closes every window, top first. Stops if the person cancels one. */
export const shutDown = async (): Promise<boolean> => {
  for (const id of useWindows.getState().stack.toReversed()) {
    if (!(await windows.requestClose(id))) return false;
  }
  return true;
};

/** Makes the browser ask before leaving while there is unsaved work. */
export const warnAboutUnsavedWork = (): (() => void) => {
  const warn = (event: BeforeUnloadEvent) => {
    const open = Object.values(useWindows.getState().windows);
    if (open.some((window) => window.hasUnsavedChanges)) event.preventDefault();
  };
  window.addEventListener("beforeunload", warn);
  return () => window.removeEventListener("beforeunload", warn);
};
