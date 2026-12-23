import type { InstalledApp } from "@/system/apps";
import { calculator } from "./calculator";
import { explorer, internetExplorer } from "./explorer";
import { flowerBox } from "./flower-box";
import { minesweeper } from "./minesweeper";
import { msDosPrompt } from "./ms-dos";
import { notepad } from "./notepad";
import { paint } from "./paint";
import { pipes } from "./pipes";
import { solitaire } from "./solitaire";
import { soundRecorder } from "./sound-recorder";

export {
  calculator,
  explorer,
  flowerBox,
  internetExplorer,
  minesweeper,
  msDosPrompt,
  notepad,
  paint,
  pipes,
  solitaire,
  soundRecorder,
};

/** Every program on this computer. Add new apps here. */
export const apps: readonly InstalledApp[] = [
  explorer,
  notepad,
  paint,
  minesweeper,
  soundRecorder,
  solitaire,
  pipes,
  flowerBox,
  msDosPrompt,
  calculator,
  internetExplorer,
];
