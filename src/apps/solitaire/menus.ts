import { command, type Menu, separator } from "@/shared/menu";
import { showMessage } from "@/system/dialogs";
import { type WindowId, windows } from "@/system/windows";

interface MenuActions {
  readonly deal: () => void;
  /** Left out when there is nothing to undo. */
  readonly undo: (() => void) | undefined;
  readonly chooseBack: () => void;
  readonly chooseOptions: () => void;
}

const showAbout = (windowId: WindowId) =>
  void showMessage(windowId, {
    title: "About Solitaire",
    message: "Solitaire\nby Wes Cherry",
    icon: "information",
    buttons: ["ok"],
    dismissButton: "ok",
  });

export const createSolitaireMenus = (
  windowId: WindowId,
  { deal, undo, chooseBack, chooseOptions }: MenuActions,
): readonly Menu[] => [
  {
    label: "&Game",
    entries: [
      command("&Deal", deal),
      separator,
      command("&Undo", undo),
      command("De&ck...", chooseBack),
      command("&Options...", chooseOptions),
      separator,
      command("E&xit", () => void windows.requestClose(windowId)),
    ],
  },
  {
    label: "&Help",
    entries: [
      command("&Help Topics"),
      separator,
      command("&About Solitaire", () => showAbout(windowId)),
    ],
  },
];
