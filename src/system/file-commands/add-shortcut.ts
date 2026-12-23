import type { FilePath, ShortcutTarget } from "@/system/files";
import { loadShortcuts } from "./load-actions";
import { rememberUndo } from "./undos";

/** Makes a shortcut with the name that someone chose. */
export const addShortcut = async (
  target: ShortcutTarget,
  name: string,
  folder: FilePath,
): Promise<void> => {
  const { createNamedShortcut } = await loadShortcuts();
  rememberUndo(await createNamedShortcut(target, name, folder));
};
