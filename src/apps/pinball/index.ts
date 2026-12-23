import { defineApp } from "@/system/apps";

export const pinball = defineApp({
  id: "pinball",
  name: "Pinball",
  icon: "pinball-1",
  commands: ["pinball"],
  defaultArgs: {},
  isSingle: true,
  // The table. The program then makes the window fit it.
  window: {
    size: { width: 608, height: 462 },
    minSize: { width: 200, height: 100 },
    resizable: false,
    maximizable: false,
  },
  load: () => import("./pinball"),
});
