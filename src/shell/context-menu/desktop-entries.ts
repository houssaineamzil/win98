import { displayProperties } from "@/apps";
import { command, type MenuEntry, separator, submenu } from "@/shared/menu";

export const desktopEntries = (onRefresh: () => void): readonly MenuEntry[] => [
  submenu("&Active Desktop", [
    command("View As &Web Page"),
    command("&Customize my Desktop...", displayProperties.open),
    command("&Update Now"),
  ]),
  separator,
  submenu("Arrange &Icons", [
    command("by &Name"),
    command("by &Type"),
    command("by &Size"),
    command("by &Date"),
    separator,
    command("&Auto Arrange", undefined, { mark: "check" }),
  ]),
  command("Lin&e Up Icons"),
  separator,
  command("R&efresh", onRefresh),
  separator,
  command("&Paste"),
  command("Paste &Shortcut"),
  separator,
  submenu("Ne&w", [
    command("&Folder"),
    command("&Shortcut"),
    separator,
    command("Text Document"),
    command("WordPad Document"),
    command("Bitmap Image"),
    command("Wave Sound"),
  ]),
  separator,
  command("P&roperties", displayProperties.open),
];

/** Programs and folders on the desktop are always there, for now. */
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
