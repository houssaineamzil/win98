import type { InstalledApp } from "@/system/apps";
import { calculator } from "./calculator";
import { explorer, internetExplorer } from "./explorer";
import { flowerBox } from "./flower-box";
import { minesweeper } from "./minesweeper";
import { msDosPrompt } from "./ms-dos";
import { notepad } from "./notepad";
import { paint } from "./paint";
import { pinball } from "./pinball";
import { pipes } from "./pipes";
import { solitaire } from "./solitaire";
import { soundRecorder } from "./sound-recorder";
import { winamp } from "./winamp";

export {
  calculator,
  explorer,
  flowerBox,
  internetExplorer,
  minesweeper,
  msDosPrompt,
  notepad,
  paint,
  pinball,
  pipes,
  solitaire,
  soundRecorder,
  winamp,
};

/** Every program on this computer. Add new apps here. */
export const apps: readonly InstalledApp[] = [
  explorer,
  notepad,
  paint,
  minesweeper,
  soundRecorder,
  solitaire,
  winamp,
  pipes,
  flowerBox,
  msDosPrompt,
  calculator,
  pinball,
  internetExplorer,
];
