import { type DocumentType, defineApp } from "@/system/apps";
import type { FilePath } from "@/system/files";

export interface NotepadArgs {
  /** The file to open. Starts empty without one. */
  readonly path?: FilePath;
}

const textTypes: readonly DocumentType[] = [
  {
    extensions: ["txt", "log", "ini", "md", "json", "js", "css", "csv"],
    icon: "notepad_file-1",
  },
  {
    // Text as well, but nobody made these for Notepad.
    extensions: ["", "bat", "conf", "sh", "svg", "ts", "webmanifest", "xml"],
    icon: "file_windows-1",
  },
];

export const notepad = defineApp<NotepadArgs>({
  id: "notepad",
  name: "Notepad",
  icon: "notepad-3",
  commands: ["notepad", "edit"],
  defaultArgs: {},
  window: { size: { width: 480, height: 321 } },
  documents: {
    types: textTypes,
    toArgs: (path) => ({ path }),
  },
  load: () => import("./notepad"),
});
