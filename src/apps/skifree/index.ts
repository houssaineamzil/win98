import { defineApp } from "@/system/apps";

export const skiFree = defineApp({
  id: "skifree",
  name: "SkiFree",
  icon: "skifree-1",
  commands: ["ski", "ski32", "skifree"],
  defaultArgs: {},
  // The game then makes the window fit its picture.
  window: {
    size: { width: 534, height: 496 },
    minSize: { width: 100, height: 100 },
    resizable: false,
    maximizable: false,
  },
  load: () => import("./skifree"),
});
