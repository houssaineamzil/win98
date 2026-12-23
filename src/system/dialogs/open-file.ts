import { openPath } from "@/system/apps";
import { type FilePath, nameOf } from "@/system/files";
import type { WindowId } from "@/system/windows";
import { showError } from "./store";

/** Opens a file with its program, or tells that there is none for it. */
export const openFile = (ownerId: WindowId | null, path: FilePath): void => {
  if (openPath(path)) return;
  void showError(
    ownerId,
    nameOf(path),
    "There is no program on this computer that can open this file yet.",
  );
};
