import { type DocumentType, defineApp } from "@/system/apps";
import type { FilePath } from "@/system/files";

export interface PaintArgs {
  /** The picture to open. Starts empty without one. */
  readonly path?: FilePath;
}

const documentTypes: readonly DocumentType[] = [
  { extensions: ["bmp", "dib"], icon: "paint_file-1" },
  { extensions: ["gif", "png"], icon: "image_gif-1" },
  { extensions: ["jfif", "jpe", "jpeg", "jpg"], icon: "image_jpeg-1" },
  { extensions: ["tif", "tiff", "webp"], icon: "image_other-1" },
];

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
    types: documentTypes,
    toArgs: (path) => ({ path }),
  },
  load: () => import("./paint"),
});
