import type { InstalledApp } from "@/system/apps";
import { explorer, internetExplorer } from "./explorer";
import { minesweeper } from "./minesweeper";
import { notepad } from "./notepad";
import { paint } from "./paint";

export { explorer, internetExplorer, minesweeper, notepad, paint };

/** Every program on this computer. Add new apps here. */
export const apps: readonly InstalledApp[] = [
  explorer,
  notepad,
  paint,
  minesweeper,
  internetExplorer,
];
