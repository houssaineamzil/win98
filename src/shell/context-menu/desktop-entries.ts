import { displayProperties } from "@/apps";
import { command, type MenuEntry, separator, submenu } from "@/shared/menu";
import {
  arrangeEntries,
  type FileCommands,
  newFileEntries,
  type Order,
} from "@/system/file-commands";

interface DesktopMenu {
  readonly commands: FileCommands;
  readonly order: Order | null;
  readonly onArrange: (order: Order) => void;
  readonly onRefresh: () => void;
}

export const desktopEntries = ({
  commands,
  order,
  onArrange,
  onRefresh,
}: DesktopMenu): readonly MenuEntry[] => [
  submenu("&Active Desktop", [
    command("View As &Web Page"),
    command("&Customize my Desktop...", displayProperties.open),
    command("&Update Now"),
  ]),
  separator,
  submenu("Arrange &Icons", arrangeEntries(order, onArrange)),
  command("Lin&e Up Icons"),
  separator,
  command("R&efresh", onRefresh),
  separator,
  command("&Paste", commands.paste),
  command("Paste &Shortcut"),
  ...(commands.undo ? [command("&Undo", commands.undo)] : []),
  separator,
  submenu("Ne&w", newFileEntries(commands)),
  separator,
  command("P&roperties", displayProperties.open),
];

/** Programs and Windows' own folders on the desktop are always there. */
export const desktopIconEntries = (
  onOpen: () => void,
  isShortcut: boolean,
): readonly MenuEntry[] => [
  command("&Open", onOpen, { isDefault: true }),
  ...(isShortcut ? [] : [command("&Explore", onOpen), command("&Find...")]),
  separator,
  command("Cu&t"),
  command("&Copy"),
  separator,
  command("Create &Shortcut"),
  command("&Delete"),
  command("Rena&me"),
  separator,
  command("P&roperties"),
];
