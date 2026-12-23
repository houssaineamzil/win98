import { defineApp } from "@/system/apps";

export const pacman = defineApp({
  id: "pacman",
  name: "Pac-Man",
  icon: "pacman-1",
  commands: ["pacman"],
  defaultArgs: {},
  // The game then makes the window fit its maze.
  window: {
    size: { width: 394, height: 496 },
    minSize: { width: 100, height: 100 },
    resizable: false,
    maximizable: false,
  },
  load: () => import("./pacman"),
});
