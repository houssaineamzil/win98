import { displayProperties } from "@/apps";
import { command, type MenuEntry, separator, submenu } from "@/shared/menu";
import { folderIcon } from "@/system/apps";
import {
  arrangeEntries,
  emptyRecycleBin,
  type FileCommands,
  newFileEntries,
} from "@/system/file-commands";
import { RECYCLED } from "@/system/files";
import type { DesktopItem } from "../desktop/desktop-items";
import type { useIconLayout } from "../desktop/use-icon-layout";

interface DesktopMenu {
  readonly commands: FileCommands;
  readonly layout: ReturnType<typeof useIconLayout>;
  readonly onRefresh: () => void;
}

export const desktopEntries = ({
  commands,
  layout,
  onRefresh,
}: DesktopMenu): readonly MenuEntry[] => [
  submenu("&Active Desktop", [
    command("View As &Web Page"),
    command("&Customize my Desktop...", displayProperties.open),
    command("&Update Now"),
  ]),
  separator,
  submenu(
    "Arrange &Icons",
    arrangeEntries(layout.order, layout.arrangeBy, {
      isOn: layout.isAuto,
      toggle: layout.toggleAuto,
    }),
  ),
  command("Lin&e Up Icons", layout.lineUp),
  separator,
  command("R&efresh", onRefresh),
  separator,
  command("&Paste", commands.paste),
  command("Paste &Shortcut", commands.pasteShortcut),
  ...(commands.undo ? [command("&Undo", commands.undo)] : []),
  separator,
  submenu("Ne&w", newFileEntries(commands)),
  separator,
  command("P&roperties", displayProperties.open),
];

/** Programs and Windows' own folders on the desktop are always there. */
export const desktopIconEntries = (
  { id, icon, isShortcut }: DesktopItem,
  onOpen: () => void,
  onCreateShortcut: () => void,
): readonly MenuEntry[] => {
  if (id === RECYCLED) {
    const isEmpty = icon === folderIcon(RECYCLED);
    return [
      command("&Open", onOpen, { isDefault: true }),
      command("&Explore", onOpen),
      separator,
      command(
        "Empty Recycle &Bin",
        isEmpty ? undefined : () => void emptyRecycleBin(null),
      ),
      separator,
      command("P&roperties"),
    ];
  }
  return [
    command("&Open", onOpen, { isDefault: true }),
    ...(isShortcut ? [] : [command("&Explore", onOpen), command("&Find...")]),
    separator,
    command("Cu&t"),
    command("&Copy"),
    separator,
    command("Create &Shortcut", onCreateShortcut),
    command("&Delete"),
    command("Rena&me"),
    separator,
    command("P&roperties"),
  ];
};
