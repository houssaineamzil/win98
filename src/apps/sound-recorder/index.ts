import { defineApp } from "@/system/apps";
import type { FilePath } from "@/system/files";

export interface SoundRecorderArgs {
  /** The sound to open. Starts empty without one. */
  readonly path?: FilePath;
}

export const soundRecorder = defineApp<SoundRecorderArgs>({
  id: "sound-recorder",
  name: "Sound Recorder",
  icon: "loudspeaker_rays-1",
  commands: ["sndrec32"],
  defaultArgs: {},
  window: {
    size: { width: 278, height: 155 },
    minSize: { width: 278, height: 155 },
  },
  documents: {
    types: [{ extensions: ["wav"], icon: "sound_file-1" }],
    toArgs: (path) => ({ path }),
  },
  load: () => import("./sound-recorder"),
});
