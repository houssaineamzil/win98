import { command, type MenuEntry, separator, submenu } from "@/shared/menu";
import { useWindows, windows } from "@/system/windows";

/** What the empty part of the taskbar shows. */
export const taskbarEntries = (): readonly MenuEntry[] => {
  const hasVisible = Object.values(useWindows.getState().windows).some(
    ({ isMinimized }) => !isMinimized,
  );
  const when = (run: () => void) => (hasVisible ? run : undefined);
  return [
    submenu("&Toolbars", [
      command("&Links"),
      command("&Address"),
      command("&Desktop"),
      command("&Quick Launch", undefined, { mark: "check" }),
      separator,
      command("&New Toolbar..."),
    ]),
    separator,
    command("Ca&scade Windows", when(windows.cascade)),
    command("Tile Windows &Horizontally", when(windows.tileHorizontally)),
    command("Tile Windows &Vertically", when(windows.tileVertically)),
    separator,
    command("&Minimize All Windows", when(windows.minimizeAll)),
    separator,
    command("P&roperties"),
  ];
};
