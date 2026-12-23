import { defineApp } from "@/system/apps";
import type { FilePath } from "@/system/files";

export interface WinampArgs {
  /** The music or skin to open. */
  readonly path?: FilePath;
}

export const winamp = defineApp<WinampArgs>({
  id: "winamp",
  name: "Winamp",
  icon: "winamp-1",
  commands: ["winamp"],
  defaultArgs: {},
  isSingle: true,
  window: { size: { width: 275, height: 116 }, isFrameless: true },
  documents: {
    types: [
      {
        extensions: ["mp3", "ogg", "m4a", "aac", "flac", "wsz"],
        icon: "media_player_file-1",
      },
    ],
    toArgs: (path) => ({ path }),
  },
  load: () => import("./winamp"),
});
