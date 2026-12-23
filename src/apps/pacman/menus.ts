import { command, type Menu, separator } from "@/shared/menu";
import { showMessage } from "@/system/dialogs";
import { type WindowId, windows } from "@/system/windows";

interface MenuState {
  readonly hasSound: boolean;
  readonly isPaused: boolean;
}

interface MenuActions {
  readonly startNew: () => void;
  /** Left out while there is nothing to pause. */
  readonly togglePause: (() => void) | undefined;
  readonly toggleSound: () => void;
}

const tell = (windowId: WindowId, title: string, message: string) => () =>
  void showMessage(windowId, {
    title,
    message,
    icon: "information",
    buttons: ["ok"],
    dismissButton: "ok",
  });

const HOW_TO_PLAY = [
  "Steer with the arrow keys, or W, A, S and D.",
  "Eat every dot, and stay away from the ghosts.",
  "After a big dot, the ghosts turn blue and you can eat them.",
  "Cherries give extra points, and 10,000 points an extra life.",
  "Press P to pause.",
].join("\n");

export const createPacmanMenus = (
  windowId: WindowId,
  { hasSound, isPaused }: MenuState,
  actions: MenuActions,
): readonly Menu[] => [
  {
    label: "&Game",
    entries: [
      command("&New", actions.startNew, { shortcut: "F2" }),
      command("&Pause", actions.togglePause, {
        shortcut: "F3",
        mark: isPaused ? "check" : undefined,
      }),
      separator,
      command("&Sound", actions.toggleSound, {
        mark: hasSound ? "check" : undefined,
      }),
      separator,
      command("E&xit", () => void windows.requestClose(windowId)),
    ],
  },
  {
    label: "&Help",
    entries: [
      command("&How to Play", tell(windowId, "How to Play", HOW_TO_PLAY)),
      separator,
      command(
        "&About Pac-Man",
        tell(
          windowId,
          "About Pac-Man",
          "Pac-Man for Windows 98\n\nA tribute with its own maze, pictures and sounds.\nPac-Man is a trademark of Bandai Namco.",
        ),
      ),
    ],
  },
];
