import { findApp } from "@/system/apps";
import type { FileEntry, FilePath } from "@/system/files";
import { useWindows, type WindowId, windows } from "@/system/windows";

/** More than anyone means to open at once. */
const MOST_FILES = 10;

/** What a view reports when something is dropped on a program or window. */
export const programTarget = (appId: string): string => `program:${appId}`;
export const windowTarget = (id: WindowId): string => `window:${id}`;

/** For the icon of a program. `undefined` when it opens no files. */
export const programDrop = (
  appId: string,
): { readonly dropTarget?: string } => {
  const opensFiles = (findApp(appId)?.documentTypes.length ?? 0) > 0;
  return opensFiles ? { dropTarget: programTarget(appId) } : {};
};

/** The files that a program would get. Folders and programs aren't any. */
export const filesIn = (entries: readonly FileEntry[]): readonly FilePath[] =>
  entries.flatMap(({ kind, path, target }) => {
    if (target) return target.kind === "file" ? [target.path] : [];
    return kind === "file" ? [path] : [];
  });

/** Opens dropped files with the program or the window under the mouse. */
export const openDropped = (
  target: string,
  paths: readonly FilePath[],
): void => {
  const chosen = paths.slice(0, MOST_FILES);
  const window = Object.values(useWindows.getState().windows).find(
    ({ id }) => windowTarget(id) === target,
  );
  if (window) {
    windows.focus(window.id);
    window.openFiles?.(chosen);
    return;
  }
  const app = findApp(target.replace(/^program:/, ""));
  for (const path of chosen) app?.openDocument(path);
};
