import { defineApp } from "@/system/apps";
import { DESKTOP, type FilePath } from "@/system/files";

export interface CreateShortcutArgs {
  /** Where the shortcut goes. */
  readonly folder: FilePath;
}

export const createShortcut = defineApp<CreateShortcutArgs>({
  id: "create-shortcut",
  name: "Create Shortcut",
  icon: "file_win_shortcut-1",
  defaultArgs: { folder: DESKTOP },
  window: {
    size: { width: 430, height: 300 },
    resizable: false,
    minimizable: false,
    maximizable: false,
    isOffTaskbar: true,
  },
  documents: {
    // It is started with a folder, but opens no files.
    types: [],
    toArgs: (folder) => ({ folder }),
  },
  load: () => import("./create-shortcut"),
});
