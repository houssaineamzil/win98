import { findApp, openPath, runCommand } from "@/system/apps";
import {
  type FilePath,
  files,
  isShortcutName,
  nameOf,
  type ShortcutTarget,
} from "@/system/files";
import type { WindowId } from "@/system/windows";
import { reportFileErrors } from "./report-file-errors";
import { showError } from "./store";

const openInExplorer = (folder: FilePath) =>
  void runCommand("explorer", folder);

const showNoProgram = (ownerId: WindowId | null, path: FilePath) =>
  showError(
    ownerId,
    nameOf(path),
    "There is no program on this computer that can open this file yet.",
  );

/** Goes where a shortcut points, or tells that nothing is there anymore. */
export const openShortcut = async (
  ownerId: WindowId | null,
  target: ShortcutTarget,
  openFolder: (folder: FilePath) => void = openInExplorer,
): Promise<void> => {
  if (target.kind === "program") {
    const app = findApp(target.id);
    if (app) app.open();
    else await showBroken(ownerId, target.id);
    return;
  }
  await reportFileErrors(ownerId, "Shortcut", async () => {
    const entry = await files.find(target.path);
    if (entry?.kind !== target.kind) {
      await showBroken(ownerId, nameOf(target.path));
    } else if (entry.kind === "folder") openFolder(entry.path);
    else openFile(ownerId, entry.path);
  });
};

const showBroken = (ownerId: WindowId | null, name: string) =>
  showError(
    ownerId,
    "Problem with Shortcut",
    `The item '${name}' that this shortcut refers to has been changed or moved, so this shortcut will no longer work properly.`,
  );

const openShortcutFile = (ownerId: WindowId | null, path: FilePath) =>
  reportFileErrors(ownerId, nameOf(path), async () => {
    const entry = await files.find(path);
    if (entry?.target) await openShortcut(ownerId, entry.target);
    else await showNoProgram(ownerId, path);
  });

/** Opens a file with its program, or tells that there is none for it. */
export const openFile = (ownerId: WindowId | null, path: FilePath): void => {
  if (isShortcutName(nameOf(path))) void openShortcutFile(ownerId, path);
  else if (!openPath(path)) void showNoProgram(ownerId, path);
};
