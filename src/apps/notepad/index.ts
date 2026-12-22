import { defineApp } from "@/system/apps";
import type { FilePath } from "@/system/files";

export interface NotepadArgs {
  /** The file to open. Starts empty without one. */
  readonly path?: FilePath;
}

export const notepad = defineApp<NotepadArgs>({
  id: "notepad",
  name: "Notepad",
  icon: "notepad-0",
  defaultArgs: {},
  window: { size: { width: 768, height: 340 } },
  documents: {
    extensions: ["txt"],
    icon: "notepad_file-1",
    toArgs: (path) => ({ path }),
  },
  load: () => import("./notepad"),
});
