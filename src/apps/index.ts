import type { InstalledApp } from "@/system/apps";
import { calculator } from "./calculator";
import { createShortcut } from "./create-shortcut";
import { displayProperties } from "./display-properties";
import { explorer, internetExplorer, openAddress } from "./explorer";
import { flowerBox } from "./flower-box";
import { minesweeper } from "./minesweeper";
import { msDosPrompt } from "./ms-dos";
import { newToolbar } from "./new-toolbar";
import { notepad } from "./notepad";
import { pacman } from "./pacman";
import { paint } from "./paint";
import { pinball } from "./pinball";
import { pipes } from "./pipes";
import { skiFree } from "./skifree";
import { snake } from "./snake";
import { solitaire } from "./solitaire";
import { soundRecorder } from "./sound-recorder";
import { taskbarProperties } from "./taskbar-properties";
import { winamp } from "./winamp";

export {
  calculator,
  displayProperties,
  explorer,
  flowerBox,
  internetExplorer,
  minesweeper,
  msDosPrompt,
  newToolbar,
  notepad,
  openAddress,
  pacman,
  paint,
  pinball,
  pipes,
  skiFree,
  snake,
  solitaire,
  soundRecorder,
  taskbarProperties,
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
  pacman,
  snake,
  skiFree,
  internetExplorer,
  taskbarProperties,
  newToolbar,
  displayProperties,
  createShortcut,
];
