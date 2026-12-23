import type { InstalledApp } from "@/system/apps";
import { explorer, internetExplorer } from "./explorer";
import { minesweeper } from "./minesweeper";
import { notepad } from "./notepad";
import { paint } from "./paint";
import { solitaire } from "./solitaire";

export { explorer, internetExplorer, minesweeper, notepad, paint, solitaire };

/** Every program on this computer. Add new apps here. */
export const apps: readonly InstalledApp[] = [
  explorer,
  notepad,
  paint,
  minesweeper,
  solitaire,
  internetExplorer,
];
