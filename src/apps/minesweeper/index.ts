import { defineApp } from "@/system/apps";

export const minesweeper = defineApp({
  id: "minesweeper",
  name: "Minesweeper",
  icon: "game_mine_1-1",
  commands: ["winmine"],
  defaultArgs: {},
  // The game then makes the window fit its board.
  window: {
    size: { width: 288, height: 368 },
    minSize: { width: 100, height: 100 },
    resizable: false,
    maximizable: false,
  },
  load: () => import("./minesweeper"),
});
