import { command, type Menu, separator } from "@/shared/menu";
import { showMessage } from "@/system/dialogs";
import type { WindowId } from "@/system/windows";
import type { View } from "./engine";

interface MenuActions {
  readonly copy: () => void;
  readonly paste: () => void;
  readonly changeView: (view: View) => void;
}

const showAbout = (windowId: WindowId) =>
  void showMessage(windowId, {
    title: "About Calculator",
    message: "Calculator\nWindows 98",
    icon: "information",
    buttons: ["ok"],
    dismissButton: "ok",
  });

export const createCalculatorMenus = (
  windowId: WindowId,
  view: View,
  { copy, paste, changeView }: MenuActions,
): readonly Menu[] => [
  {
    label: "&Edit",
    entries: [
      command("&Copy", copy, { shortcut: "Ctrl+C" }),
      command("&Paste", paste, { shortcut: "Ctrl+V" }),
    ],
  },
  {
    label: "&View",
    entries: [
      command("S&tandard", () => changeView("standard"), {
        mark: view === "standard" ? "bullet" : undefined,
      }),
      command("&Scientific", () => changeView("scientific"), {
        mark: view === "scientific" ? "bullet" : undefined,
      }),
    ],
  },
  {
    label: "&Help",
    entries: [
      command("&Help Topics"),
      separator,
      command("&About Calculator", () => showAbout(windowId)),
    ],
  },
];
