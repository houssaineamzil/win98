import { command, type Menu, separator } from "@/shared/menu";
import { showMessage } from "@/system/dialogs";
import { type WindowId, windows } from "@/system/windows";

interface MenuState {
  readonly isFast: boolean;
  readonly hasSound: boolean;
  readonly isPaused: boolean;
}

interface MenuActions {
  readonly startNew: () => void;
  /** Left out while there is nothing to pause. */
  readonly togglePause: (() => void) | undefined;
  readonly toggleFast: () => void;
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
  "Turn with the left and right arrow keys. Down goes straight down, Up stops.",
  "Or point where you want to go with the mouse.",
  "Press Space or click to jump. Do it again in the air to turn over.",
  "Ramps throw you higher. Land on your skis to get style points.",
  "Press F to ski faster, and P to pause.",
  "They say something hungry lives below 2000 meters.",
].join("\n");

export const createSkiFreeMenus = (
  windowId: WindowId,
  { isFast, hasSound, isPaused }: MenuState,
  actions: MenuActions,
): readonly Menu[] => [
  {
    label: "&Game",
    entries: [
      command("Ne&w", actions.startNew, { shortcut: "F2" }),
      command("&Pause", actions.togglePause, {
        shortcut: "F3",
        mark: isPaused ? "check" : undefined,
      }),
      separator,
      command("Ski &Fast", actions.toggleFast, {
        mark: isFast ? "check" : undefined,
      }),
      command("S&ound", actions.toggleSound, {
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
        "&About SkiFree",
        tell(
          windowId,
          "About SkiFree",
          "SkiFree\nfor Windows 98\n\nDrawn again after the game by Chris Pirih.",
        ),
      ),
    ],
  },
];
