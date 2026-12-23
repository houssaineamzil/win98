import { newToolbar, taskbarProperties } from "@/apps";
import { command, type MenuEntry, separator, submenu } from "@/shared/menu";
import { folderTitle } from "@/system/files";
import { type BuiltInToolbar, taskbar, useTaskbar } from "@/system/taskbar";
import { canMinimizeAll, canTile, useWindows, windows } from "@/system/windows";

const builtIn: readonly (readonly [string, BuiltInToolbar])[] = [
  ["&Links", "links"],
  ["&Address", "address"],
  ["&Desktop", "desktop"],
  ["&Quick Launch", "quickLaunch"],
];

const toolbarEntries = (): readonly MenuEntry[] => {
  const { toolbars, folders } = useTaskbar.getState();
  return [
    ...builtIn.map(([label, name]) =>
      command(label, () => taskbar.toggleToolbar(name), {
        mark: toolbars[name] ? "check" : undefined,
      }),
    ),
    ...folders.map((folder) =>
      command(folderTitle(folder), () => taskbar.removeFolder(folder), {
        mark: "check",
      }),
    ),
    separator,
    command("&New Toolbar...", newToolbar.open),
  ];
};

/** What the empty part of the taskbar shows. */
export const taskbarEntries = (): readonly MenuEntry[] => {
  const state = useWindows.getState();
  const tile = (run: () => void) => (canTile(state) ? run : undefined);
  const { undoable } = state;
  return [
    submenu("&Toolbars", toolbarEntries()),
    separator,
    command("Ca&scade Windows", tile(windows.cascade)),
    command("Tile Windows &Horizontally", tile(windows.tileHorizontally)),
    command("Tile Windows &Vertically", tile(windows.tileVertically)),
    separator,
    command(
      "&Minimize All Windows",
      canMinimizeAll(state) ? windows.minimizeAll : undefined,
    ),
    ...(undoable
      ? [command(`&Undo ${undoable.kind}`, windows.undoArrangement)]
      : []),
    separator,
    command("P&roperties", taskbarProperties.open),
  ];
};
