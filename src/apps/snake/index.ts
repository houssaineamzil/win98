import { defineApp } from "@/system/apps";

export const snake = defineApp({
  id: "snake",
  name: "Snake",
  icon: "snake-1",
  commands: ["snake"],
  defaultArgs: {},
  // The game then makes the window fit its board.
  window: {
    size: { width: 374, height: 346 },
    minSize: { width: 100, height: 100 },
    resizable: false,
    maximizable: false,
  },
  load: () => import("./snake"),
});
