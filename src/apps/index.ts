import type { InstalledApp } from "@/system/apps";
import { explorer } from "./explorer";
import { internetExplorer } from "./internet-explorer";
import { notepad } from "./notepad";

export { explorer, internetExplorer, notepad };

/** Every program on this computer. Add new apps here. */
export const apps: readonly InstalledApp[] = [
  explorer,
  notepad,
  internetExplorer,
];
