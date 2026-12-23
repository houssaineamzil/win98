import { command, type MenuEntry, separator, submenu } from "@/shared/menu";
import type { Order } from "./arrange";
import type { FileCommands } from "./use-file-commands";

const orders: readonly (readonly [Order, string, string])[] = [
  ["name", "by &Name", "Sorts items alphabetically by name."],
  ["type", "by &Type", "Sorts items by type."],
  ["size", "by &Size", "Sorts items by size, from smallest to largest."],
  ["date", "by &Date", "Sorts items by date, newest first."],
];

export const arrangeEntries = (
  current: Order | null,
  /** Left out where there is nothing to arrange. */
  onChange: ((order: Order) => void) | undefined,
  /** Left out where the icons can't be moved. */
  auto: { readonly isOn: boolean; readonly toggle?: () => void } = {
    isOn: true,
  },
): readonly MenuEntry[] => [
  ...orders.map(([order, label, description]) =>
    command(label, onChange && (() => onChange(order)), {
      mark: current === order ? "bullet" : undefined,
      description,
    }),
  ),
  separator,
  command("&Auto Arrange", auto.toggle, {
    mark: auto.isOn ? "check" : undefined,
    description: "Arranges the icons automatically.",
  }),
];

/** A right-click on a file or folder. */
export const itemEntries = (
  commands: FileCommands,
  onOpen: () => void,
): readonly MenuEntry[] =>
  commands.isInBin
    ? [
        command("R&estore", commands.restore),
        separator,
        command("Cu&t", commands.cut),
        separator,
        command("&Delete", commands.remove),
        separator,
        command("P&roperties", commands.showProperties, { isDefault: true }),
      ]
    : [
        command("&Open", onOpen, { isDefault: true }),
        separator,
        submenu("Se&nd To", [
          command("3½ Floppy (A)"),
          command("Desktop as Shortcut", commands.sendToDesktop),
          command("Mail Recipient"),
          command("My Documents", commands.sendToDocuments),
        ]),
        separator,
        command("Cu&t", commands.cut),
        command("&Copy", commands.copy),
        separator,
        command("Create &Shortcut", commands.createShortcut),
        command("&Delete", commands.remove),
        command("Rena&me", commands.rename),
        separator,
        command("P&roperties", commands.showProperties),
      ];

/** What "New" makes. */
export const newFileEntries = (
  commands: FileCommands | null,
): readonly MenuEntry[] => [
  command("&Folder", commands?.newFolder),
  command("&Shortcut", commands?.newShortcut),
  separator,
  command("&Text Document", commands?.newTextDocument),
  command("WordPad Document"),
  command("Bitmap Image"),
  command("Wave Sound"),
];
