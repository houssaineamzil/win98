import { defineApp } from "@/system/apps";
import type { FilePath } from "@/system/files";
import { pictureTypes } from "./picture-types";

export interface PaintArgs {
  /** The picture to open. Starts empty without one. */
  readonly path?: FilePath;
}

export const paint = defineApp<PaintArgs>({
  id: "paint",
  name: "Paint",
  icon: "paint-1",
  commands: ["mspaint", "pbrush"],
  defaultArgs: {},
  window: {
    size: { width: 960, height: 540 },
    minSize: { width: 275, height: 400 },
  },
  documents: {
    extensions: [...pictureTypes.keys()],
    icon: "paint_file-1",
    toArgs: (path) => ({ path }),
  },
  load: () => import("./paint"),
});
